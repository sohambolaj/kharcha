package app.kharcha;
import android.content.*; import android.provider.Telephony; import android.telephony.SmsMessage; import androidx.work.*;
public class Sms extends BroadcastReceiver {
 @Override public void onReceive(Context c,Intent i){
  if(!Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(i.getAction()))return;
  StringBuilder t=new StringBuilder();
  for(SmsMessage m:Telephony.Sms.Intents.getMessagesFromIntent(i))t.append(m.getMessageBody());
  String link=c.getSharedPreferences("k",0).getString("link","");
  if(link.isEmpty()||!t.toString().contains("debited by"))return; // OTPs never leave the phone
  WorkManager.getInstance(c).enqueue(new OneTimeWorkRequest.Builder(Send.class)
   .setInputData(new Data.Builder().putString("link",link).putString("sms",t.toString()).build())
   .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()).build());
 }
}
