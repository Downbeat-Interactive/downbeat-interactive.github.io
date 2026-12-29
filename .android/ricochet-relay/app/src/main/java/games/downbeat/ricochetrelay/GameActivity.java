package games.downbeat.ricochetrelay;

import android.app.Activity;
import android.app.AlertDialog;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** A local-only shell. No JavaScript interface, network permission or remote navigation. */
public final class GameActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ROOT = "https://" + HOST + "/game/";
    private static final int INK = Color.rgb(17, 15, 40);
    private static final int MINT = Color.rgb(86, 255, 219);
    private static final String CSP = "default-src 'none'; script-src 'self'; "
            + "style-src 'unsafe-inline'; connect-src 'self'; media-src 'self'; "
            + "img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'";

    private WebView web;
    private FrameLayout root;
    private FrameLayout pauseOverlay;
    private boolean pageLoaded, foreground, focused, didFocus, resumeRequired, startupFailed;
    private static final String[] GAME_FILES = {
            "index.html", "game.js", "sound.js", "snapback.mp3", "redline.mp3"
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams attrs = getWindow().getAttributes();
            attrs.layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attrs);
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(INK);
        root.setClipToPadding(true);
        web = new WebView(this);
        web.setBackgroundColor(INK);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);

        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view,
                                                                          WebResourceRequest request) {
                return respond(request);
            }

            @Override public boolean shouldOverrideUrlLoading(WebView view,
                                                               WebResourceRequest request) {
                Uri url = request.getUrl();
                if (request.isForMainFrame() && isOrigin(url)
                        && "/game/pause".equals(url.getPath())) {
                    requestPause();
                    return true;
                }
                // The game is a single document. No other navigation, even inside this origin.
                return true;
            }

            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request,
                                                        WebResourceResponse response) {
                if (request.isForMainFrame()) {
                    showStartupError("Local game response: HTTP " + response.getStatusCode());
                }
            }

            @Override public void onReceivedError(WebView view, WebResourceRequest request,
                                                   WebResourceError error) {
                if (request.isForMainFrame()) {
                    showStartupError("Local game load failed (" + error.getErrorCode() + ")");
                }
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (!startupFailed && url.startsWith(ROOT + "index.html")) {
                    pageLoaded = true;
                    if (didFocus && (!focused || !foreground)) resumeRequired = true;
                    applyPauseState();
                }
            }
        });

        root.addView(web, new FrameLayout.LayoutParams(-1, -1));
        createPauseOverlay();
        setContentView(root);
        configureInsets();
        hideBars();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        // Check the real Android AssetManager before navigating, not a desktop ZIP view.
        // A malformed archive path used to masquerade as a network HTTP error.
        if (preflightGameFiles()) web.loadUrl(ROOT + "index.html");
    }

    private boolean preflightGameFiles() {
        for (String name : GAME_FILES) {
            try (InputStream input = getAssets().open("game/" + name)) {
                if (input.read() < 0) throw new IOException("empty file");
            } catch (IOException e) {
                showStartupError("Missing packaged game file: " + name);
                return false;
            }
        }
        return true;
    }

    private void showStartupError(String detail) {
        if (startupFailed || isFinishing()) return;
        startupFailed = true;
        pageLoaded = false;
        web.setVisibility(View.GONE);
        pauseOverlay.setVisibility(View.GONE);
        LinearLayout notice = new LinearLayout(this);
        notice.setOrientation(LinearLayout.VERTICAL);
        notice.setGravity(Gravity.CENTER);
        notice.setPadding(dp(24), dp(20), dp(24), dp(20));
        TextView message = new TextView(this);
        message.setText("Ricochet Relay could not open its offline game files.\n\n"
                + detail + "\nInstall the corrected app build; Wi-Fi is not required.");
        message.setTextColor(Color.WHITE);
        message.setTextSize(18);
        message.setGravity(Gravity.CENTER);
        notice.addView(message, new LinearLayout.LayoutParams(-1, -2));
        Button exit = new Button(this);
        exit.setText(R.string.exit);
        exit.setOnClickListener(v -> finish());
        notice.addView(exit, new LinearLayout.LayoutParams(-2, -2));
        root.addView(notice, new FrameLayout.LayoutParams(-1, -1));
    }

    private static boolean isOrigin(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost())
                && url.getPort() == -1 && url.getUserInfo() == null;
    }

    private WebResourceResponse respond(WebResourceRequest request) {
        Uri url = request.getUrl();
        if (!isOrigin(url) || !"GET".equals(request.getMethod())) return notFound();

        String path = url.getPath();
        String asset, mime, encoding = "UTF-8";
        // Exact allowlist; arbitrary asset, file, content and external URLs cannot be read.
        if ("/game/index.html".equals(path)) {
            asset = "game/index.html"; mime = "text/html";
        } else if ("/game/game.js".equals(path)) {
            asset = "game/game.js"; mime = "text/javascript";
        } else if ("/game/sound.js".equals(path)) {
            asset = "game/sound.js"; mime = "text/javascript";
        } else if ("/game/snapback.mp3".equals(path)) {
            asset = "game/snapback.mp3"; mime = "audio/mpeg"; encoding = null;
        } else if ("/game/redline.mp3".equals(path)) {
            asset = "game/redline.mp3"; mime = "audio/mpeg"; encoding = null;
        } else {
            return notFound();
        }
        try {
            Map<String, String> headers = new HashMap<>();
            headers.put("Content-Security-Policy", CSP);
            headers.put("Cache-Control", "no-store");
            headers.put("X-Content-Type-Options", "nosniff");
            return new WebResourceResponse(mime, encoding, 200, "OK", headers,
                    getAssets().open(asset));
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                new HashMap<>(), new ByteArrayInputStream(new byte[0]));
    }

    private void configureInsets() {
        if (Build.VERSION.SDK_INT >= 30) getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            int left = 0, right = 0, top = 0, bottom = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                Insets safe = insets.getInsetsIgnoringVisibility(
                        WindowInsets.Type.displayCutout() | WindowInsets.Type.mandatorySystemGestures());
                left = safe.left; right = safe.right; top = safe.top; bottom = safe.bottom;
            } else if (Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                left = insets.getDisplayCutout().getSafeInsetLeft();
                right = insets.getDisplayCutout().getSafeInsetRight();
                top = insets.getDisplayCutout().getSafeInsetTop();
                bottom = insets.getDisplayCutout().getSafeInsetBottom();
            }
            root.setPadding(left, top, right, bottom);
            return insets;
        });
        root.requestApplyInsets();
    }

    @SuppressWarnings("deprecation")
    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(
                        WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }

    private int dp(int n) {
        return (int) (n * getResources().getDisplayMetrics().density + .5f);
    }

    private void createPauseOverlay() {
        pauseOverlay = new FrameLayout(this);
        pauseOverlay.setBackgroundColor(Color.argb(245, 17, 15, 40));
        pauseOverlay.setClickable(true);
        LinearLayout menu = new LinearLayout(this);
        menu.setOrientation(LinearLayout.VERTICAL);
        menu.setGravity(Gravity.CENTER_HORIZONTAL);
        menu.setPadding(dp(16), dp(8), dp(16), dp(8));

        TextView heading = new TextView(this);
        heading.setText(R.string.paused);
        heading.setTextColor(Color.WHITE);
        heading.setTextSize(28);
        heading.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        heading.setGravity(Gravity.CENTER);
        menu.addView(heading, new LinearLayout.LayoutParams(-1, -2));

        Button resume = new Button(this);
        resume.setText(R.string.resume);
        resume.setTextColor(INK);
        resume.setBackgroundTintList(android.content.res.ColorStateList.valueOf(MINT));
        resume.setOnClickListener(v -> {
            resumeRequired = false;
            hideBars();
            applyPauseState();
        });
        LinearLayout.LayoutParams first = new LinearLayout.LayoutParams(-1, dp(54));
        first.topMargin = dp(12);
        menu.addView(resume, first);

        Button privacy = new Button(this);
        privacy.setText(R.string.privacy);
        privacy.setOnClickListener(v -> new AlertDialog.Builder(this)
                .setTitle(R.string.privacy).setMessage(R.string.privacy_text)
                .setPositiveButton(R.string.close, null).show());
        menu.addView(privacy, new LinearLayout.LayoutParams(-1, dp(48)));

        Button exit = new Button(this);
        exit.setText(R.string.exit);
        exit.setOnClickListener(v -> finish());
        menu.addView(exit, new LinearLayout.LayoutParams(-1, dp(48)));

        // Wrap instead of filling the entire landscape court; fit tiny multi-window heights.
        android.widget.ScrollView scrolling = new android.widget.ScrollView(this);
        scrolling.setFillViewport(false);
        scrolling.addView(menu, new android.widget.ScrollView.LayoutParams(-1, -2));
        FrameLayout.LayoutParams menuSize =
                new FrameLayout.LayoutParams(dp(250), -2, Gravity.CENTER);
        pauseOverlay.addView(scrolling, menuSize);
        pauseOverlay.setVisibility(View.GONE);
        root.addView(pauseOverlay, new FrameLayout.LayoutParams(-1, -1));
    }

    private void requestPause() {
        resumeRequired = true;
        applyPauseState();
    }

    private void applyPauseState() {
        if (web == null || startupFailed) return;
        boolean paused = resumeRequired || !foreground || !focused;
        web.setImportantForAccessibility(paused
                ? View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
                : View.IMPORTANT_FOR_ACCESSIBILITY_AUTO);
        pauseOverlay.setVisibility(resumeRequired ? View.VISIBLE : View.GONE);
        if (pageLoaded) {
            // The page resets its elapsed-time anchor and suspends music explicitly.
            // Only literal booleans are passed to this trusted, bundled document.
            web.evaluateJavascript("window.__ricochetAppPaused=" + paused
                    + ";window.dispatchEvent(new Event('ricochet-app-lifecycle'));", null);
        }
    }

    private void back() {
        if (startupFailed || resumeRequired) finish();
        else requestPause();
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { back(); }

    @Override protected void onResume() {
        super.onResume();
        foreground = true;
        if (web != null) {
            web.onResume();
            applyPauseState();
        }
        hideBars();
    }

    @Override protected void onPause() {
        foreground = false;
        if (pageLoaded && didFocus) resumeRequired = true;
        applyPauseState();
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus && focused && didFocus && pageLoaded) resumeRequired = true;
        focused = hasFocus;
        if (hasFocus) {
            didFocus = true;
            hideBars();
        }
        applyPauseState();
    }

    @Override protected void onDestroy() {
        if (web != null) {
            root.removeView(web);
            web.stopLoading();
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }
}
