package app.kharcha;
import android.app.Activity; import android.content.Intent; import android.os.Bundle; import android.webkit.*;
public class Main extends Activity {
 static final String SITE="https://kharcha-kzad.onrender.com";
 WebView w;
 @Override public void onCreate(Bundle b){super.onCreate(b);
  w=new WebView(this);setContentView(w);
  w.getSettings().setJavaScriptEnabled(true);w.getSettings().setDomStorageEnabled(true);
  w.setWebChromeClient(new WebChromeClient());
  w.setWebViewClient(new WebViewClient(){@Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
   if(r.getUrl().toString().startsWith(SITE+"/"))return false;
   startActivity(new Intent(Intent.ACTION_VIEW,r.getUrl()));return true;}});
  w.addJavascriptInterface(this,"Android");w.loadUrl(SITE+"/");
  requestPermissions(new String[]{android.Manifest.permission.RECEIVE_SMS},1);}
 @JavascriptInterface public void connect(String link){
  if(link.isEmpty()||link.startsWith(SITE+"/api/ingest/"))getSharedPreferences("k",0).edit().putString("link",link).apply();}
}
