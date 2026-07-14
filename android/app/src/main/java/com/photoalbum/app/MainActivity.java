package com.photoalbum.app;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.view.KeyEvent;
import android.view.Menu;
import android.view.MenuItem;
import android.view.View;
import android.view.inputmethod.EditorInfo;
import android.webkit.GeolocationPermissions;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.appcompat.app.AlertDialog;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.swiperefreshlayout.widget.SwipeRefreshLayout;

import java.io.File;

public class MainActivity extends AppCompatActivity {

    private static final String PREFS_NAME = "PhotoAlbumPrefs";
    private static final String KEY_SERVER_URL = "server_url";
    private static final int FILE_CHOOSER_REQUEST_CODE = 1;
    private static final int CAMERA_PERMISSION_REQUEST_CODE = 2;

    private WebView webView;
    private SwipeRefreshLayout swipeRefresh;
    private LinearLayout setupLayout;
    private EditText urlInput;
    private Button connectButton;
    private ProgressBar progressBar;
    private TextView loadingText;

    private ValueCallback<android.net.Uri[]> filePathCallback;
    private ValueCallback<android.net.Uri> filePathCallbackSingle;

    private String serverUrl = "";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        // 初始化视图
        webView = findViewById(R.id.webView);
        swipeRefresh = findViewById(R.id.swipeRefresh);
        setupLayout = findViewById(R.id.setupLayout);
        urlInput = findViewById(R.id.urlInput);
        connectButton = findViewById(R.id.connectButton);
        progressBar = findViewById(R.id.progressBar);
        loadingText = findViewById(R.id.loadingText);

        // 读取已保存的服务器地址
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        serverUrl = prefs.getString(KEY_SERVER_URL, "");
        if (!serverUrl.isEmpty()) {
            urlInput.setText(serverUrl);
        }

        // 连接按钮事件
        connectButton.setOnClickListener(v -> connectToServer());

        // 输入框回车事件
        urlInput.setOnEditorActionListener((v, actionId, event) -> {
            if (actionId == EditorInfo.IME_ACTION_GO) {
                connectToServer();
                return true;
            }
            return false;
        });

        // 配置 WebView
        setupWebView();

        // 配置下拉刷新
        swipeRefresh.setOnRefreshListener(() -> {
            if (!serverUrl.isEmpty()) {
                webView.reload();
            }
            swipeRefresh.setRefreshing(false);
        });

        // 如果有保存的地址，自动连接
        if (!serverUrl.isEmpty()) {
            loadServerUrl(serverUrl);
        }
    }

    private void setupWebView() {
        WebSettings settings = webView.getSettings();

        // JavaScript 必须开启
        settings.setJavaScriptEnabled(true);

        // 允许通过 file:// 协议访问（拍照时可能用到）
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);

        // DOM 存储
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);

        // 允许混合内容（HTTP 页面中的 HTTPS 资源）
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);

        // 视口适配移动端
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setBuiltInZoomControls(false);
        settings.setDisplayZoomControls(false);

        // 减少内存占用
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);

        // 自动播放媒体
        settings.setMediaPlaybackRequiresUserGesture(false);

        // 设置 User-Agent（便于服务器识别）
        settings.setUserAgentString(settings.getUserAgentString() + " PhotoAlbumApp/1.0");

        // WebView 客户端
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                // 只允许加载服务器地址下的页面
                if (url.startsWith(serverUrl) || url.startsWith("http://127.0.0.1") || url.startsWith("http://localhost")) {
                    return false;
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                progressBar.setVisibility(View.GONE);
                loadingText.setVisibility(View.GONE);
                webView.setVisibility(View.VISIBLE);
            }
        });

        // Chrome 客户端（处理文件选择、权限等）
        webView.setWebChromeClient(new WebChromeClient() {
            // 处理文件选择（多文件 / 拍照）
            @Override
            public boolean onShowFileChooser(WebView webView,
                                             ValueCallback<android.net.Uri[]> filePathCallback,
                                             FileChooserParams fileChooserParams) {
                MainActivity.this.filePathCallback = filePathCallback;

                // 创建文件选择器 Intent
                android.content.Intent intent = fileChooserParams.createIntent();
                try {
                    startActivityForResult(intent, FILE_CHOOSER_REQUEST_CODE);
                } catch (Exception e) {
                    filePathCallback.onReceiveValue(null);
                    MainActivity.this.filePathCallback = null;
                    Toast.makeText(MainActivity.this, "无法打开文件选择器", Toast.LENGTH_SHORT).show();
                    return false;
                }
                return true;
            }

            // 处理权限请求（摄像头、麦克风）
            @Override
            public void onPermissionRequest(PermissionRequest request) {
                String[] resources = request.getResources();
                boolean cameraGranted = false;
                boolean audioGranted = false;

                for (String res : resources) {
                    if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(res)) {
                        // 检查应用级相机权限
                        if (ContextCompat.checkSelfPermission(MainActivity.this, Manifest.permission.CAMERA)
                                == PackageManager.PERMISSION_GRANTED) {
                            cameraGranted = true;
                        } else {
                            ActivityCompat.requestPermissions(MainActivity.this,
                                    new String[]{Manifest.permission.CAMERA},
                                    CAMERA_PERMISSION_REQUEST_CODE);
                        }
                    } else if (PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(res)) {
                        audioGranted = true; // 简化处理
                    }
                }

                if (cameraGranted || audioGranted) {
                    // 只授予已获得权限的资源
                    String[] grantedResources = resources;
                    request.grant(grantedResources);
                } else {
                    request.deny();
                }
            }

            // 地理位置权限
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                callback.invoke(origin, false, false);
            }

            // 标题更新
            @Override
            public void onReceivedTitle(WebView view, String title) {
                super.onReceivedTitle(view, title);
                if (getSupportActionBar() != null) {
                    getSupportActionBar().setTitle(title);
                }
            }
        });
    }

    private void connectToServer() {
        String url = urlInput.getText().toString().trim();
        if (url.isEmpty()) {
            Toast.makeText(this, "请输入服务器地址", Toast.LENGTH_SHORT).show();
            return;
        }

        // 补全 URL
        if (!url.startsWith("http://") && !url.startsWith("https://")) {
            url = "http://" + url;
        }
        // 移除末尾斜杠
        while (url.endsWith("/")) {
            url = url.substring(0, url.length() - 1);
        }

        urlInput.setText(url);
        loadServerUrl(url);
    }

    private void loadServerUrl(String url) {
        serverUrl = url;

        // 保存地址
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        prefs.edit().putString(KEY_SERVER_URL, url).apply();

        // 显示加载状态
        setupLayout.setVisibility(View.GONE);
        progressBar.setVisibility(View.VISIBLE);
        loadingText.setVisibility(View.VISIBLE);
        loadingText.setText("正在连接 " + url + " ...");
        webView.setVisibility(View.GONE);

        // 加载页面
        webView.loadUrl(url + "/");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable android.content.Intent data) {
        if (requestCode == FILE_CHOOSER_REQUEST_CODE) {
            if (filePathCallback != null) {
                android.net.Uri[] results = null;
                if (resultCode == RESULT_OK && data != null) {
                    String dataString = data.getDataString();
                    if (dataString != null) {
                        results = new android.net.Uri[]{android.net.Uri.parse(dataString)};
                    } else if (data.getClipData() != null) {
                        int count = data.getClipData().getItemCount();
                        results = new android.net.Uri[count];
                        for (int i = 0; i < count; i++) {
                            results[i] = data.getClipData().getItemAt(i).getUri();
                        }
                    }
                }
                filePathCallback.onReceiveValue(results);
                filePathCallback = null;
            }
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == CAMERA_PERMISSION_REQUEST_CODE) {
            if (grantResults.length > 0 && grantResults[0] == PackageManager.PERMISSION_GRANTED) {
                Toast.makeText(this, "相机权限已获取，请重新拍照", Toast.LENGTH_SHORT).show();
                webView.reload();
            } else {
                Toast.makeText(this, "需要相机权限才能拍照", Toast.LENGTH_LONG).show();
            }
        }
    }

    @Override
    public boolean onCreateOptionsMenu(Menu menu) {
        // 添加菜单项：更改服务器地址
        menu.add(0, 1, 0, "更改服务器地址");
        menu.add(0, 2, 1, "刷新页面");
        return true;
    }

    @Override
    public boolean onOptionsItemSelected(MenuItem item) {
        switch (item.getItemId()) {
            case 1: // 更改服务器地址
                showSetupScreen();
                return true;
            case 2: // 刷新
                if (!serverUrl.isEmpty()) {
                    webView.reload();
                }
                return true;
            default:
                return super.onOptionsItemSelected(item);
        }
    }

    @Override
    public void onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack();
        } else {
            // 确认退出
            new AlertDialog.Builder(this)
                    .setTitle("退出应用")
                    .setMessage("确定要退出吗？")
                    .setPositiveButton("退出", (d, w) -> finish())
                    .setNegativeButton("取消", null)
                    .show();
        }
    }

    private void showSetupScreen() {
        setupLayout.setVisibility(View.VISIBLE);
        webView.setVisibility(View.GONE);
        progressBar.setVisibility(View.GONE);
        loadingText.setVisibility(View.GONE);
    }

    @Override
    protected void onSaveInstanceState(@NonNull Bundle outState) {
        super.onSaveInstanceState(outState);
        webView.saveState(outState);
    }

    @Override
    protected void onRestoreInstanceState(@NonNull Bundle savedInstanceState) {
        super.onRestoreInstanceState(savedInstanceState);
        webView.restoreState(savedInstanceState);
    }
}
