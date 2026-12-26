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
 boolean unlocked,asking;long left;
 boolean lockOn(){return getSharedPreferences("k",0).getBoolean("lock",false);}
 @Override public void onStart(){super.onStart();if(unlocked&&left>0&&android.os.SystemClock.elapsedRealtime()-left>30000)unlocked=false;}
 @Override public void onStop(){super.onStop();if(unlocked)left=android.os.SystemClock.elapsedRealtime();}
 @Override public void onResume(){super.onResume();Sms.scan(this);
  android.app.KeyguardManager k=getSystemService(android.app.KeyguardManager.class);
  if(!lockOn()||unlocked||!k.isDeviceSecure()){unlocked=true;w.setVisibility(android.view.View.VISIBLE);return;}
  w.setVisibility(android.view.View.INVISIBLE);
  if(!asking){asking=true;unlock(k);}}
 void unlock(android.app.KeyguardManager k){
  if(android.os.Build.VERSION.SDK_INT<29){startActivityForResult(k.createConfirmDeviceCredentialIntent("Kharcha","Unlock to see your spending"),7);return;}
  android.hardware.biometrics.BiometricPrompt.Builder b=new android.hardware.biometrics.BiometricPrompt.Builder(this).setTitle("Unlock Kharcha");
  if(android.os.Build.VERSION.SDK_INT>=30)b.setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_WEAK|android.hardware.biometrics.BiometricManager.Authenticators.DEVICE_CREDENTIAL);
  else b.setDeviceCredentialAllowed(true);
  b.build().authenticate(new android.os.CancellationSignal(),getMainExecutor(),new android.hardware.biometrics.BiometricPrompt.AuthenticationCallback(){
   @Override public void onAuthenticationSucceeded(android.hardware.biometrics.BiometricPrompt.AuthenticationResult r){asking=false;unlocked=true;left=0;w.setVisibility(android.view.View.VISIBLE);}
   @Override public void onAuthenticationError(int code,CharSequence message){asking=false;finish();}
  });
 }
 @Override protected void onActivityResult(int c,int r,Intent i){if(c!=7)return;asking=false;if(r==RESULT_OK){unlocked=true;left=0;}else finish();}
 @JavascriptInterface public boolean locked(){return lockOn();}
 @JavascriptInterface public void setLock(boolean on){getSharedPreferences("k",0).edit().putBoolean("lock",on).apply();}
 @Override public void onRequestPermissionsResult(int c,String[] p,int[] r){Sms.scan(this);}
 @JavascriptInterface public void connect(String token){
  SharedPreferences.Editor e=getSharedPreferences("k",0).edit().remove("link");
  if(token.isEmpty()){e.remove("t").apply();androidx.work.WorkManager.getInstance(this).cancelAllWork();return;}
  if(!token.matches("[a-f0-9]{32}"))return;
  e.putString("t",Vault.seal(token)).apply();Sms.scan(this);runOnUiThread(this::ask);
  androidx.work.WorkManager.getInstance(this).enqueueUniquePeriodicWork("alerts",androidx.work.ExistingPeriodicWorkPolicy.KEEP,new androidx.work.PeriodicWorkRequest.Builder(Alerts.class,15,java.util.concurrent.TimeUnit.MINUTES).build());
  if(android.os.Build.VERSION.SDK_INT>=33&&checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)runOnUiThread(()->requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},2));}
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
