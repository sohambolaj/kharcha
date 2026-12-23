package app.kharcha;
import android.content.Context; import androidx.work.*; import java.net.*; import java.io.*;
public class Send extends Worker {
 public Send(Context c,WorkerParameters p){super(c,p);}
 void note(String s){getApplicationContext().getSharedPreferences("k",0).edit().putString("upload",s).apply();}
 @Override public Result doWork(){
  try{HttpURLConnection h=(HttpURLConnection)new URL(getInputData().getString("link")).openConnection();
   h.setDoOutput(true);h.setConnectTimeout(60000);h.setReadTimeout(60000);h.setRequestProperty("Content-Type","text/plain; charset=utf-8");
   try(OutputStream o=h.getOutputStream()){o.write(getInputData().getString("sms").getBytes("UTF-8"));}
   int code=h.getResponseCode();
   if(code!=200){note("error "+code);return Result.retry();}
   try(BufferedReader r=new BufferedReader(new InputStreamReader(h.getInputStream()))){note(r.readLine());}
   return Result.success();
  }catch(IOException e){note("no connection, will retry");return Result.retry();}
 }
}
