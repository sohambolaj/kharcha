package app.kharcha;
import android.content.Context; import androidx.work.*; import java.net.*; import java.io.*;
public class Send extends Worker {
 public Send(Context c,WorkerParameters p){super(c,p);}
 @Override public Result doWork(){
  try{HttpURLConnection h=(HttpURLConnection)new URL(getInputData().getString("link")).openConnection();
   h.setDoOutput(true);h.setConnectTimeout(60000);h.setReadTimeout(60000);h.setRequestProperty("Content-Type","text/plain; charset=utf-8");
   try(OutputStream o=h.getOutputStream()){o.write(getInputData().getString("sms").getBytes("UTF-8"));}
   return h.getResponseCode()==200?Result.success():Result.retry();
  }catch(IOException e){return Result.retry();}
 }
}
