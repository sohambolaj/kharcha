package app.kharcha;
import android.app.*; import android.content.*; import androidx.work.*; import java.io.*; import java.net.*; import org.json.JSONArray;
public class Alerts extends Worker {
 public Alerts(Context c,WorkerParameters p){super(c,p);}
 @Override public Result doWork(){
  Context c=getApplicationContext();String token=Vault.token(c);if(token.isEmpty())return Result.success();
  try{HttpURLConnection h=(HttpURLConnection)new URL(Main.SITE+"/api/alerts").openConnection();
   h.setRequestMethod("POST");h.setRequestProperty("X-Ingest-Token",token);h.setInstanceFollowRedirects(false);h.setConnectTimeout(60000);h.setReadTimeout(60000);
   if(h.getResponseCode()!=200)return Result.success();
   try(BufferedReader r=new BufferedReader(new InputStreamReader(h.getInputStream(),"UTF-8"))){
    JSONArray a=new JSONArray(r.readLine());NotificationManager n=c.getSystemService(NotificationManager.class);
    n.createNotificationChannel(new NotificationChannel("a","Alerts",NotificationManager.IMPORTANCE_DEFAULT));
    PendingIntent open=PendingIntent.getActivity(c,0,new Intent(c,Main.class),PendingIntent.FLAG_IMMUTABLE);
    for(int i=0;i<a.length();i++)n.notify(a.getString(i).hashCode(),new Notification.Builder(c,"a").setSmallIcon(R.drawable.rupee).setContentTitle("Kharcha").setContentText(a.getString(i)).setContentIntent(open).setAutoCancel(true).build());
   }
  }catch(Exception e){return Result.success();}
  return Result.success();
 }
}
