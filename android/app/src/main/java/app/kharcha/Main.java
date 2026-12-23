package app.kharcha;
import android.app.Activity; import android.content.*; import android.content.pm.PackageManager; import android.os.Bundle; import android.webkit.*; import org.json.JSONObject;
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
  }
 @Override public void onResume(){super.onResume();Sms.scan(this);}
 @Override public void onRequestPermissionsResult(int c,String[] p,int[] r){Sms.scan(this);}
 @JavascriptInterface public void connect(String token){
  SharedPreferences.Editor e=getSharedPreferences("k",0).edit().remove("link");
  if(token.isEmpty()){e.remove("t").apply();androidx.work.WorkManager.getInstance(this).cancelAllWork();return;}
  if(!token.matches("[a-f0-9]{32}"))return;
  e.putString("t",Vault.seal(token)).apply();Sms.scan(this);runOnUiThread(this::ask);}
 boolean asked;
 void ask(){
  if(asked||checkSelfPermission(android.Manifest.permission.READ_SMS)==PackageManager.PERMISSION_GRANTED)return;asked=true;
  new android.app.AlertDialog.Builder(this).setTitle("Add payments from bank SMS")
   .setMessage("Kharcha checks your SMS on this phone and uploads only UPI debit alerts from your bank, including the last 30 days. OTPs and personal messages are never uploaded.")
   .setPositiveButton("Allow",(d,i)->requestPermissions(new String[]{android.Manifest.permission.RECEIVE_SMS,android.Manifest.permission.READ_SMS},1))
   .setNegativeButton("Not now",null).show();
 }
 @JavascriptInterface public void scan(){Sms.scan(this);}
 @JavascriptInterface public String status(){
  SharedPreferences p=getSharedPreferences("k",0);
  try{return new JSONObject()
   .put("perm",checkSelfPermission(android.Manifest.permission.RECEIVE_SMS)==PackageManager.PERMISSION_GRANTED&&checkSelfPermission(android.Manifest.permission.READ_SMS)==PackageManager.PERMISSION_GRANTED)
   .put("linked",!Vault.token(this).isEmpty()).put("heard",p.getLong("heard",0))
   .put("found",p.getInt("found",0)).put("upload",p.getString("upload","none yet")).toString();
  }catch(Exception e){return "{}";}
 }
}
