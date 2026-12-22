package kr.travellog.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.View;
import android.webkit.*;
import java.io.*;

/**
 * index.html을 보여 주는 화면. 구글 지도는 인터넷에서 불러온다.
 * 앱을 열 때 저장소에 더 새로운 index.html이 있으면 받아서 바꾼다. 주소(HOST)는 그대로라 기록은 유지된다.
 */
public class Main extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String SOURCE = "https://raw.githubusercontent.com/yuejh75/travel-log/main/index.html";
    static final int APK = 3;
    static final int PICK = 1, SAVE = 2, LOC = 3;
    WebView web;
    ValueCallback<Uri[]> picking;
    String pending;
    GeolocationPermissions.Callback locating;
    String locOrigin;
    SharedPreferences pref;
    volatile String page;
    volatile int pageVersion;
    boolean checking;
    long checked;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        pref = getPreferences(MODE_PRIVATE);
        choosePage();
        web = new WebView(this);
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                if (!HOST.equals(r.getUrl().getHost())) return null;
                try {
                    if ("/index.html".equals(r.getUrl().getPath()))
                        return new WebResourceResponse("text/html", "utf-8", new ByteArrayInputStream(page.getBytes("UTF-8")));
                } catch (IOException e) { /* 아래에서 빈 응답 */ }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
            }
            // API 24부터 호출된다. (컴파일용 라이브러리가 23이라 @Override를 붙이지 않음)
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!r.isForMainFrame() || HOST.equals(u.getHost())) return false;
                String scheme = u.getScheme();
                if ("https".equals(scheme) || "http".equals(scheme)) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, u)); }
                    catch (ActivityNotFoundException e) { toast("링크를 열 앱이 없습니다."); }
                }
                return true;
            }
        });
        final GestureDetector hold = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public void onLongPress(MotionEvent e) {
                float d = getResources().getDisplayMetrics().density;
                web.evaluateJavascript("window.appLongPress&&appLongPress(" + e.getX() / d + "," + e.getY() / d + ")", null);
            }
        });
        web.setOnTouchListener(new View.OnTouchListener() {
            public boolean onTouch(View v, MotionEvent e) { hold.onTouchEvent(e); return false; }
        });
        web.setWebChromeClient(new WebChromeClient() {
            // 위치는 이 앱의 화면에만 허용한다. 안에 띄운 구글 지도 페이지에는 주지 않는다.
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (!HOST.equals(Uri.parse(origin).getHost())) { cb.invoke(origin, false, false); return; }
                if (hasLocation()) { cb.invoke(origin, true, false); return; }
                locating = cb;
                locOrigin = origin;
                requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOC);
            }
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (picking != null) picking.onReceiveValue(null);
                picking = cb;
                String[] a = p.getAcceptTypes();
                boolean img = a != null && a.length > 0 && a[0].startsWith("image");
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(img ? "image/*" : "*/*")
                    .putExtra(Intent.EXTRA_ALLOW_MULTIPLE, p.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE);
                try { startActivityForResult(i, PICK); }
                catch (ActivityNotFoundException e) { picking = null; toast("파일을 고를 앱이 없습니다."); return false; }
                return true;
            }
        });
        web.loadUrl("https://" + HOST + "/index.html");
    }

    File saved() { return new File(getFilesDir(), "index.html"); }

    /** 앱에 든 화면과 받아 둔 화면 가운데 새것을 고른다. 두 번 연속 열리지 못한 버전은 버린다. */
    void choosePage() {
        try {
            page = Update.read(getAssets().open("index.html"));
            pageVersion = Update.version(page)[0];
        } catch (IOException e) { throw new RuntimeException(e); }
        try {
            if (!saved().exists()) return;
            String s = Update.read(new FileInputStream(saved()));
            int[] v = Update.version(s);
            if (v == null || v[0] <= pageVersion || v[1] > APK || v[0] == pref.getInt("bad", 0)) { saved().delete(); return; }
            int tries = pref.getInt("tryVersion", 0) == v[0] ? pref.getInt("tries", 0) : 0;
            if (tries >= 2) { pref.edit().putInt("bad", v[0]).remove("tries").commit(); saved().delete(); return; }
            pref.edit().putInt("tryVersion", v[0]).putInt("tries", tries + 1).commit();
            page = s;
            pageVersion = v[0];
        } catch (IOException e) { /* 앱에 든 화면을 쓴다 */ }
    }

    @Override protected void onResume() {
        super.onResume();
        long now = android.os.SystemClock.elapsedRealtime();
        if (checking || (checked != 0 && now - checked < 5 * 60 * 1000)) return;
        checking = true;
        checked = now;
        new Thread(new Runnable() { public void run() {
            boolean fresh = false, old = false;
            try {
                String s = Update.download(SOURCE);
                int[] v = Update.version(s);
                if (v != null && v[0] > pageVersion && v[0] != pref.getInt("bad", 0)) {
                    if (v[1] > APK) old = true;
                    else { Update.write(saved(), s); fresh = true; }
                }
            } catch (Exception e) { /* 인터넷이 없으면 지금 화면을 그대로 쓴다 */ }
            final boolean f = fresh, o = old;
            runOnUiThread(new Runnable() { public void run() {
                checking = false;
                if (isDestroyed()) return;
                if (o) toast("새 기능을 쓰려면 새 APK를 설치해 주세요.");
                if (f) applyIfIdle();
            }});
        }}).start();
    }

    /** 입력 중이 아니면 바로 바꾸고, 입력 중이면 다음에 앱을 열 때 바꾼다. */
    void applyIfIdle() {
        web.evaluateJavascript("!!(window.appIdle&&appIdle())", new ValueCallback<String>() {
            public void onReceiveValue(String v) {
                if (!"true".equals(v)) { toast("새 버전을 받았습니다. 앱을 다시 켜면 적용됩니다."); return; }
                choosePage();
                web.reload();
            }
        });
    }

    boolean hasLocation() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override public void onRequestPermissionsResult(int req, String[] p, int[] g) {
        if (req != LOC || locating == null) return;
        locating.invoke(locOrigin, hasLocation(), false);
        locating = null;
    }

    class Bridge {
        /** 화면이 정상으로 열렸다는 신호. */
        @JavascriptInterface public void ready() { pref.edit().remove("tries").apply(); }

        /** 백업 저장: 위치는 항상 사용자가 직접 고른다. */
        @JavascriptInterface public void save(final String name, final String text) {
            runOnUiThread(new Runnable() { public void run() {
                pending = text;
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                    .setType("application/json").putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, SAVE); }
                catch (ActivityNotFoundException e) { pending = null; toast("파일을 저장할 앱이 없습니다."); }
            }});
        }
    }

    @Override protected void onActivityResult(int req, int res, Intent d) {
        if (req == PICK && picking != null) {
            Uri[] out = null;
            if (res == RESULT_OK && d != null) {
                ClipData c = d.getClipData();
                if (c != null) {
                    out = new Uri[c.getItemCount()];
                    for (int i = 0; i < out.length; i++) out[i] = c.getItemAt(i).getUri();
                } else if (d.getData() != null) out = new Uri[]{d.getData()};
            }
            picking.onReceiveValue(out);
            picking = null;
        } else if (req == SAVE) {
            String text = pending;
            pending = null;
            if (res != RESULT_OK || d == null || d.getData() == null || text == null) { toast("백업을 저장하지 않았습니다."); return; }
            try {
                OutputStream o = getContentResolver().openOutputStream(d.getData());
                try { o.write(text.getBytes("UTF-8")); } finally { o.close(); }
                toast("백업 파일을 저장했습니다.");
            } catch (Exception e) { toast("백업 파일을 저장하지 못했습니다."); }
        }
    }

    void toast(String m) { web.evaluateJavascript("window.appToast&&appToast('" + m + "')", null); }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!!(window.appBack&&appBack())", new ValueCallback<String>() {
            public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
}
