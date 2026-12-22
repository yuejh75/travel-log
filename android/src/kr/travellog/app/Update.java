package kr.travellog.app;

import java.io.*;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** 새 화면 파일을 받아 확인한다. 안드로이드 기능을 쓰지 않아 PC에서도 시험할 수 있다. */
final class Update {
    static final Pattern MARK = Pattern.compile("<meta name=\"travel-log\" content=\"(\\d{1,6}) (\\d{1,6})\">");
    static final int MAX = 5 * 1024 * 1024;

    /** {화면 버전, 필요한 APK 버전}. 이 앱의 온전한 화면 파일이 아니면 null. */
    static int[] version(String html) {
        if (html == null || !html.startsWith("<!DOCTYPE html>") || !html.trim().endsWith("</html>")) return null;
        Matcher m = MARK.matcher(html);
        return m.find() ? new int[]{Integer.parseInt(m.group(1)), Integer.parseInt(m.group(2))} : null;
    }

    static String read(InputStream in) throws IOException {
        try {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = in.read(b)) > 0; ) {
                o.write(b, 0, n);
                if (o.size() > MAX) throw new IOException("too large");
            }
            return o.toString("UTF-8");
        } finally { in.close(); }
    }

    static String download(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(10000);
            c.setReadTimeout(15000);
            c.setUseCaches(false);
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            return read(c.getInputStream());
        } finally { c.disconnect(); }
    }

    /** 반쯤 쓰인 파일이 남지 않도록 임시 파일에 쓴 뒤 바꾼다. */
    static void write(File f, String text) throws IOException {
        File t = new File(f.getPath() + ".tmp");
        FileOutputStream o = new FileOutputStream(t);
        try { o.write(text.getBytes("UTF-8")); o.getFD().sync(); } finally { o.close(); }
        if (!t.renameTo(f)) throw new IOException("rename");
    }
}
