package app.kharcha;
import android.content.*; import android.content.pm.PackageManager; import android.database.Cursor; import android.net.Uri; import android.provider.Telephony; import android.telephony.SmsMessage; import androidx.work.*;
public class Sms extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){
  if(!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(i.getAction()))return;
  StringBuilder t=new StringBuilder();
  String from="";
  for(SmsMessage m:Telephony.Sms.Intents.getMessagesFromIntent(i)){t.append(m.getMessageBody());from=m.getOriginatingAddress();}
  SharedPreferences p=c.getSharedPreferences("k",0);
  p.edit().putLong("heard",System.currentTimeMillis()).apply();
  String link=p.getString("link","");
  if(!link.isEmpty()&&bank(from,t.toString()))send(c,link,t.toString()); // OTPs never leave the phone
 }
 // Only a UPI debit alert from a named sender (not a phone number) may leave the phone
 static boolean bank(String from,String body){
  return from!=null&&from.matches(".*[A-Za-z].*")&&java.util.regex.Pattern.compile("A/c \\w+ debited by Rs\\.? ?[0-9,.]+ for UPI payment to ",java.util.regex.Pattern.CASE_INSENSITIVE).matcher(body).find();
 }
 static void send(Context c,String link,String sms){
  WorkManager.getInstance(c).enqueue(new OneTimeWorkRequest.Builder(Send.class)
   .setInputData(new Data.Builder().putString("link",link).putString("sms",sms).build())
   .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build());
 }
 // Picks up messages the phone did not hand over in the background
 static synchronized void scan(Context c){
  SharedPreferences p=c.getSharedPreferences("k",0);
  String link=p.getString("link","");
  if(link.isEmpty()||c.checkSelfPermission(android.Manifest.permission.READ_SMS)!=PackageManager.PERMISSION_GRANTED)return;
  long since=p.getLong("since",System.currentTimeMillis()-30L*86400000);int n=0;
  try(Cursor q=c.getContentResolver().query(Uri.parse("content://sms/inbox"),new String[]{"body","date","address"},"date>? AND body LIKE '%debited by%'",new String[]{String.valueOf(since)},"date ASC")){
   while(q!=null&&q.moveToNext()){if(bank(q.getString(2),q.getString(0))){send(c,link,q.getString(0));n++;}since=q.getLong(1);}
   p.edit().putLong("since",since).putInt("found",n).apply();
  }catch(Exception e){p.edit().putString("upload","inbox error: "+e.getMessage()).apply();}
 }
}
