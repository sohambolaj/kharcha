package app.kharcha;
import android.content.Context; import androidx.work.*; import java.net.*; import java.io.*;
public class Send extends Worker {
 public Send(Context c,WorkerParameters p){super(c,p);}
 void note(String s){getApplicationContext().getSharedPreferences("k",0).edit().putString("upload",s).apply();}
 @Override public Result doWork(){
  String token=Vault.token(getApplicationContext()),sms=Vault.open(getInputData().getString("sms"));
  if(token.isEmpty()||sms.isEmpty())return Result.failure();
  try{HttpURLConnection h=(HttpURLConnection)new URL(Main.SITE+"/api/ingest").openConnection();
   h.setRequestProperty("X-Ingest-Token",token);h.setInstanceFollowRedirects(false);
   h.setDoOutput(true);h.setConnectTimeout(60000);h.setReadTimeout(60000);h.setRequestProperty("Content-Type","text/plain; charset=utf-8");
   try(OutputStream o=h.getOutputStream()){o.write(sms.getBytes("UTF-8"));}
   int code=h.getResponseCode();
   if(code!=200){note("error "+code);return Result.retry();}
   try(BufferedReader r=new BufferedReader(new InputStreamReader(h.getInputStream()))){note(r.readLine());}
   return Result.success();
  }catch(IOException e){note("no connection, will retry");return Result.retry();}
 }
}
