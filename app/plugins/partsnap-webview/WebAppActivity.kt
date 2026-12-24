package com.snapfix.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ContentValues
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.ColorStateList
import android.graphics.Bitmap
import android.graphics.Color
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import java.io.File

/**
 * PartSnap's main (and only launcher) screen: a full-screen WebView around the live web app
 * at https://snapfix-mvp.vercel.app/app.
 *
 * - File inputs (camera capture, photo picker, PDF picker) are bridged through onShowFileChooser.
 * - localStorage / IndexedDB stay enabled so manuals stored in the browser stay on the device.
 * - System back walks web history before leaving the app.
 * - Excel/CSV exports (blob + <a download>) are saved through the PartSnapAndroid bridge.
 */
class WebAppActivity : AppCompatActivity() {

    companion object {
        private const val START_URL = "https://snapfix-mvp.vercel.app/app"
        private const val APP_HOST = "snapfix-mvp.vercel.app"
        private const val FILE_PROVIDER_SUFFIX = ".fileprovider"
        private const val MAX_DOWNLOAD_BASE64 = 24 * 1024 * 1024 // ~24MB base64 (~18MB file)
    }

    private lateinit var webView: WebView
    private lateinit var progressBar: ProgressBar

    private var filePathCallback: ValueCallback<Array<Uri>>? = null
    private var pendingCameraUri: Uri? = null
    private var pendingCameraFile: File? = null
    private var pendingAccepts: List<String> = emptyList()
    private var pendingMultiple: Boolean = false

    private val fileChooserLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback
            filePathCallback = null
            if (callback == null) return@registerForActivityResult
            if (result.resultCode != Activity.RESULT_OK) {
                callback.onReceiveValue(null)
                return@registerForActivityResult
            }
            val uris = extractUris(result.data)
            callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
        }

    private val cameraLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            val callback = filePathCallback
            filePathCallback = null
            val uri = pendingCameraUri
            pendingCameraUri = null
            val file = pendingCameraFile
            pendingCameraFile = null
            if (callback == null) return@registerForActivityResult
            if (result.resultCode == Activity.RESULT_OK && uri != null) {
                callback.onReceiveValue(arrayOf(uri))
            } else {
                deleteQuietly(file)
                callback.onReceiveValue(null)
            }
        }

    private val cameraPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
            if (granted) {
                if (!launchCamera()) {
                    cancelFileChooser(getString(R.string.web_camera_unavailable))
                }
            } else {
                cancelFileChooser(getString(R.string.web_camera_permission_needed))
            }
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowCompat.getInsetsController(window, window.decorView).apply {
            isAppearanceLightStatusBars = true
            isAppearanceLightNavigationBars = true
        }
        window.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

        val bg = Color.parseColor("#F6F7F9")
        val root = FrameLayout(this).apply { setBackgroundColor(bg) }

        webView = WebView(this).apply {
            setBackgroundColor(bg)
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }
        root.addView(webView)

        progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            progressTintList = ColorStateList.valueOf(Color.parseColor("#0F1115"))
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dp(3)
            ).apply { gravity = Gravity.TOP }
        }
        root.addView(progressBar)

        setContentView(root)

        ViewCompat.setOnApplyWindowInsetsListener(root) { v, insets ->
            val bars = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            insets
        }

        configureWebView()

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        val restored = savedInstanceState?.let { webView.restoreState(it) }
        if (restored == null) {
            webView.loadUrl(START_URL)
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView() {
        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.loadWithOverviewMode = true
        settings.useWideViewPort = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.javaScriptCanOpenWindowsAutomatically = false
        settings.setSupportMultipleWindows(false)
        settings.mediaPlaybackRequiresUserGesture = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.allowFileAccess = false
        settings.allowContentAccess = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        // Keep the bright PartSnap UI even when the phone is in dark mode.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            @Suppress("DEPRECATION")
            settings.forceDark = WebSettings.FORCE_DARK_OFF
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            settings.setAlgorithmicDarkeningAllowed(false)
        }

        webView.addJavascriptInterface(WebBridge(), "PartSnapAndroid")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                return handleUri(request.url)
            }

            override fun onPageStarted(view: WebView?, url: String?, favicon: Bitmap?) {
                progressBar.visibility = View.VISIBLE
            }

            override fun onPageFinished(view: WebView, url: String?) {
                progressBar.visibility = View.GONE
                injectDownloadShim(view)
            }

            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError
            ) {
                if (request.isForMainFrame) {
                    progressBar.visibility = View.GONE
                    showErrorPage(view)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                progressBar.progress = newProgress
                progressBar.visibility = if (newProgress >= 100) View.GONE else View.VISIBLE
            }

            override fun onShowFileChooser(
                view: WebView?,
                callback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                if (callback == null) return false
                filePathCallback?.onReceiveValue(null)
                filePathCallback = callback

                val params = fileChooserParams
                if (params == null) {
                    cancelFileChooser(null)
                    return true
                }

                val accepts = params.acceptTypes?.map { it.trim() }?.filter { it.isNotEmpty() } ?: emptyList()
                val multiple = params.mode == WebChromeClient.FileChooserParams.MODE_OPEN_MULTIPLE
                pendingAccepts = accepts
                pendingMultiple = multiple

                val wantsImage = accepts.any { isImageAccept(it) }
                if (params.isCaptureEnabled && wantsImage) {
                    if (ContextCompat.checkSelfPermission(
                            this@WebAppActivity,
                            Manifest.permission.CAMERA
                        ) == PackageManager.PERMISSION_GRANTED
                    ) {
                        if (!launchCamera()) {
                            openFilePicker(accepts, multiple)
                        }
                    } else {
                        cameraPermissionLauncher.launch(Manifest.permission.CAMERA)
                    }
                } else {
                    openFilePicker(accepts, multiple)
                }
                return true
            }
        }

        webView.setDownloadListener { url, _, _, _, _ ->
            if (!url.isNullOrBlank() && (url.startsWith("http://") || url.startsWith("https://"))) {
                openExternally(Uri.parse(url))
            }
        }
    }

    private fun handleUri(uri: Uri): Boolean {
        val scheme = uri.scheme?.lowercase() ?: return false
        if (scheme == "http" || scheme == "https") {
            val host = uri.host?.lowercase() ?: return false
            if (host == APP_HOST) return false
            openExternally(uri)
            return true
        }
        if (scheme == "about" || scheme == "blob" || scheme == "data" || scheme == "javascript") {
            return false
        }
        openExternally(uri)
        return true
    }

    private fun openExternally(uri: Uri) {
        try {
            startActivity(Intent(Intent.ACTION_VIEW, uri).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        } catch (_: ActivityNotFoundException) {
            Toast.makeText(this, R.string.web_no_app_to_open, Toast.LENGTH_SHORT).show()
        } catch (_: Exception) {
            Toast.makeText(this, R.string.web_no_app_to_open, Toast.LENGTH_SHORT).show()
        }
    }

    private fun isImageAccept(raw: String): Boolean {
        val a = raw.trim().lowercase()
        if (a.startsWith("image/")) return true
        return a == ".jpg" || a == ".jpeg" || a == ".png" || a == ".webp" ||
            a == ".heic" || a == ".heif" || a == ".gif" || a == "jpg" || a == "jpeg" || a == "png"
    }

    private fun openFilePicker(accepts: List<String>, multiple: Boolean) {
        val imageOnly = accepts.isNotEmpty() && accepts.all { isImageAccept(it) }
        val mimes = linkedSetOf<String>()
        var allowAny = false
        for (raw in accepts) {
            val a = raw.trim().lowercase()
            when {
                a.isEmpty() || a == "*/*" -> allowAny = true
                isImageAccept(a) -> mimes.add("image/*")
                a == ".pdf" || a == "pdf" || a == "application/pdf" -> mimes.add("application/pdf")
                a.contains("/") -> mimes.add(a)
                else -> allowAny = true
            }
        }

        val intent = if (imageOnly) {
            // On Android 13+ this surfaces the system photo picker, otherwise the gallery/browser.
            Intent(Intent.ACTION_GET_CONTENT).apply {
                type = "image/*"
                addCategory(Intent.CATEGORY_OPENABLE)
                if (multiple) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
        } else {
            Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                addCategory(Intent.CATEGORY_OPENABLE)
                when {
                    allowAny || mimes.isEmpty() -> type = "*/*"
                    mimes.size == 1 -> {
                        type = mimes.first()
                        if (mimes.first() == "application/pdf") {
                            putExtra(Intent.EXTRA_MIME_TYPES, arrayOf("application/pdf"))
                        }
                    }
                    else -> {
                        type = "*/*"
                        putExtra(Intent.EXTRA_MIME_TYPES, mimes.toTypedArray())
                    }
                }
                if (multiple) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            }
        }

        try {
            fileChooserLauncher.launch(intent)
        } catch (_: ActivityNotFoundException) {
            if (intent.action == Intent.ACTION_OPEN_DOCUMENT) {
                val fallback = Intent(Intent.ACTION_GET_CONTENT).apply {
                    addCategory(Intent.CATEGORY_OPENABLE)
                    type = intent.type ?: "*/*"
                    if (multiple) putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
                    intent.getStringArrayExtra(Intent.EXTRA_MIME_TYPES)?.let {
                        putExtra(Intent.EXTRA_MIME_TYPES, it)
                    }
                }
                try {
                    fileChooserLauncher.launch(fallback)
                } catch (_: Exception) {
                    cancelFileChooser(getString(R.string.web_no_file_picker))
                }
            } else {
                cancelFileChooser(getString(R.string.web_no_file_picker))
            }
        } catch (_: Exception) {
            cancelFileChooser(getString(R.string.web_no_file_picker))
        }
    }

    /**
     * Launches the system camera app to capture a photo for a file input.
     * Returns false when no camera app is available or the intent could not start.
     */
    private fun launchCamera(): Boolean {
        return try {
            val dir = File(cacheDir, "camera").apply { mkdirs() }
            val file = File(dir, "partsnap_${System.currentTimeMillis()}.jpg")
            val uri = FileProvider.getUriForFile(this, packageName + FILE_PROVIDER_SUFFIX, file)
            val intent = Intent(MediaStore.ACTION_IMAGE_CAPTURE).apply {
                putExtra(MediaStore.EXTRA_OUTPUT, uri)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
                clipData = ClipData.newRawUri("PartSnap photo", uri)
            }
            if (intent.resolveActivity(packageManager) == null) {
                deleteQuietly(file)
                false
            } else {
                val flags = Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                packageManager.queryIntentActivities(intent, PackageManager.MATCH_DEFAULT_ONLY).forEach { info ->
                    grantUriPermission(info.activityInfo.packageName, uri, flags)
                }
                pendingCameraUri = uri
                pendingCameraFile = file
                cameraLauncher.launch(intent)
                true
            }
        } catch (_: Exception) {
            pendingCameraUri?.let { uri ->
                try {
                    revokeUriPermission(
                        uri,
                        Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                    )
                } catch (_: Exception) {
                }
            }
            pendingCameraUri = null
            deleteQuietly(pendingCameraFile)
            pendingCameraFile = null
            false
        }
    }

    private fun extractUris(data: Intent?): List<Uri> {
        if (data == null) return emptyList()
        val out = ArrayList<Uri>()
        val clip: ClipData? = data.clipData
        if (clip != null) {
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i)?.uri?.let { out.add(it) }
            }
        }
        if (out.isEmpty()) {
            data.data?.let { out.add(it) }
        }
        return out
    }

    private fun cancelFileChooser(message: String?) {
        val callback = filePathCallback
        filePathCallback = null
        callback?.onReceiveValue(null)
        if (!message.isNullOrBlank()) {
            Toast.makeText(this, message, Toast.LENGTH_SHORT).show()
        }
    }

    private fun deleteQuietly(file: File?) {
        if (file != null) {
            try {
                if (file.exists()) file.delete()
            } catch (_: Exception) {
            }
        }
    }

    private fun injectDownloadShim(view: WebView) {
        view.evaluateJavascript(DOWNLOAD_SHIM_JS, null)
    }

    private fun showErrorPage(view: WebView) {
        val html = """
            <!doctype html>
            <html lang="ko"><head><meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1">
            <style>
            html,body{height:100%;margin:0;background:#F6F7F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F1115}
            .wrap{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:32px;box-sizing:border-box;text-align:center}
            h1{font-size:20px;margin:0 0 10px}
            p{font-size:14px;color:#6B7280;margin:0 0 24px;line-height:1.5}
            a{display:inline-block;background:#0F1115;color:#fff;text-decoration:none;font-size:15px;font-weight:600;padding:14px 28px;border-radius:14px}
            </style></head>
            <body><div class="wrap">
            <h1>PartSnap을 불러오지 못했습니다</h1>
            <p>인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p>
            <a href="#" onclick="try{PartSnapAndroid.reloadApp()}catch(e){};return false;">다시 시도</a>
            </div></body></html>
        """.trimIndent()
        view.loadDataWithBaseURL("https://$APP_HOST/", html, "text/html", "utf-8", null)
    }

    private inner class WebBridge {
        @JavascriptInterface
        fun saveFile(fileName: String?, mimeType: String?, base64Data: String?): Boolean {
            return saveDownload(
                fileName ?: "partsnap_download",
                mimeType?.ifBlank { "application/octet-stream" } ?: "application/octet-stream",
                base64Data ?: ""
            )
        }

        @JavascriptInterface
        fun reloadApp() {
            runOnUiThread { webView.loadUrl(START_URL) }
        }

        @JavascriptInterface
        fun showToast(message: String?) {
            if (!message.isNullOrBlank()) {
                runOnUiThread {
                    Toast.makeText(this@WebAppActivity, message, Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun saveDownload(fileName: String, mimeType: String, base64Data: String): Boolean {
        if (base64Data.isEmpty() || base64Data.length > MAX_DOWNLOAD_BASE64) {
            return false
        }
        val safeName = fileName
            .replace(Regex("[\\\\/:*?\"<>|\\x00-\\x1F]"), "_")
            .trim()
            .ifBlank { "partsnap_download" }
        return try {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val resolver = contentResolver
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                    put(MediaStore.Downloads.MIME_TYPE, mimeType)
                    put(MediaStore.Downloads.IS_PENDING, 1)
                }
                val collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI
                val uri = resolver.insert(collection, values)
                    ?: throw IllegalStateException("insert failed")
                resolver.openOutputStream(uri)?.use { it.write(bytes) }
                    ?: throw IllegalStateException("open failed")
                val done = ContentValues().apply { put(MediaStore.Downloads.IS_PENDING, 0) }
                resolver.update(uri, done, null, null)
                runOnUiThread {
                    Toast.makeText(
                        this,
                        getString(R.string.web_saved_to_downloads, safeName),
                        Toast.LENGTH_LONG
                    ).show()
                }
            } else {
                val dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS) ?: filesDir
                if (!dir.exists()) dir.mkdirs()
                val file = File(dir, safeName)
                file.outputStream().use { it.write(bytes) }
                MediaScannerConnection.scanFile(this, arrayOf(file.absolutePath), arrayOf(mimeType), null)
                runOnUiThread {
                    Toast.makeText(
                        this,
                        getString(R.string.web_saved_to_downloads, safeName),
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
            true
        } catch (_: Exception) {
            runOnUiThread {
                Toast.makeText(this, R.string.web_save_failed, Toast.LENGTH_SHORT).show()
            }
            false
        }
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onDestroy() {
        val callback = filePathCallback
        filePathCallback = null
        callback?.onReceiveValue(null)
        deleteQuietly(pendingCameraFile)
        pendingCameraFile = null
        if (::webView.isInitialized) {
            try {
                webView.stopLoading()
                (webView.parent as? ViewGroup)?.removeView(webView)
                webView.destroy()
            } catch (_: Exception) {
            }
        }
        super.onDestroy()
    }
}

/**
 * Wraps anchor downloads of blob: URLs (the app's xlsx/csv exports) so they are written to the
 * device's Downloads folder through the PartSnapAndroid bridge instead of being dropped by WebView.
 */
private const val DOWNLOAD_SHIM_JS = """
(function () {
  if (window.__partsnapDownloadShimInstalled) return;
  window.__partsnapDownloadShimInstalled = true;
  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    try {
      var href = this.getAttribute('href') || this.href || '';
      var download = this.getAttribute('download');
      if (download !== null && href.indexOf('blob:') === 0 && window.PartSnapAndroid && window.PartSnapAndroid.saveFile) {
        var anchor = this;
        var filename = download || 'partsnap_download';
        fetch(href).then(function (res) { return res.blob(); }).then(function (blob) {
          var reader = new FileReader();
          reader.onloadend = function () {
            try {
              var result = String(reader.result || '');
              var comma = result.indexOf(',');
              var b64 = comma >= 0 ? result.substring(comma + 1) : '';
              var mime = blob.type || 'application/octet-stream';
              PartSnapAndroid.saveFile(filename, mime, b64);
            } catch (e) {}
          };
          reader.readAsDataURL(blob);
        }).catch(function () {
          try { origClick.call(anchor); } catch (e) {}
        });
        return;
      }
    } catch (e) {}
    return origClick.apply(this, arguments);
  };
})();
"""
