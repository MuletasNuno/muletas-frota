package pt.muletas.frota;

import android.app.*;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;
import java.net.*;

public class MainActivity extends Activity {
    private WebView browser;
    private String address;

    public void onCreate(Bundle state) {
        super.onCreate(state);
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets;
        });
        Button server = new Button(this);
        server.setText("Muletas   ·   Configurar servidor");
        server.setOnClickListener(v -> configure());
        layout.addView(server);
        browser = new WebView(this);
        layout.addView(browser, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(layout);
        WebSettings settings = browser.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        browser.setWebChromeClient(new WebChromeClient());
        browser.setWebViewClient(new WebViewClient() {
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !request.getUrl().toString().startsWith(address + "/");
            }
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError error) {
                if (req.isForMainFrame())
                    Toast.makeText(MainActivity.this, "Verifique o endereço, o Wi-Fi e o servidor.", Toast.LENGTH_LONG).show();
            }
        });
        address = getPreferences(0).getString("server", "");
        if (address.isEmpty()) configure();
        else browser.loadUrl(address + "/");
    }

    private void configure() {
        EditText field = new EditText(this);
        field.setSingleLine();
        field.setHint("192.168.1.20:8766");
        field.setText(address);
        AlertDialog dialog = new AlertDialog.Builder(this)
            .setTitle("Ligar ao computador")
            .setMessage("Use uma rede privada de confiança. Introduza o endereço indicado no terminal.")
            .setView(field).setNegativeButton("Cancelar", null)
            .setPositiveButton("Ligar", null).show();
        dialog.getButton(-1).setOnClickListener(v -> {
            try {
                String value = field.getText().toString().trim();
                URI uri = URI.create(value.contains("://") ? value : "http://" + value);
                String ip = uri.getHost();
                if (ip == null || !ip.matches("[0-9.]+") || !InetAddress.getByName(ip).isSiteLocalAddress()
                    || !"http".equals(uri.getScheme()) || uri.getPort() > 65535)
                    throw new IllegalArgumentException();
                address = "http://" + ip + ":" + (uri.getPort() < 1 ? 8766 : uri.getPort());
                getPreferences(0).edit().putString("server", address).apply();
                dialog.dismiss();
                browser.loadUrl(address + "/");
            } catch (Exception e) {
                field.setError("Use o IPv4 privado do computador e a porta.");
            }
        });
    }
}
