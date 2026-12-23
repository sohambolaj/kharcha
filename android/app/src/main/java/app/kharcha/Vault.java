package app.kharcha;
import android.content.Context; import android.security.keystore.KeyGenParameterSpec; import android.util.Base64;
import java.security.KeyStore; import javax.crypto.*; import javax.crypto.spec.GCMParameterSpec;
// AES-GCM with a key that never leaves the Android Keystore
class Vault {
 static synchronized SecretKey key() throws Exception {
  KeyStore s=KeyStore.getInstance("AndroidKeyStore");s.load(null);
  if(!s.containsAlias("kharcha")){KeyGenerator g=KeyGenerator.getInstance("AES","AndroidKeyStore");
   g.init(new KeyGenParameterSpec.Builder("kharcha",3).setBlockModes("GCM").setEncryptionPaddings("NoPadding").build());g.generateKey();}
  return (SecretKey)s.getKey("kharcha",null);}
 static String seal(String v){try{Cipher c=Cipher.getInstance("AES/GCM/NoPadding");c.init(Cipher.ENCRYPT_MODE,key());
  byte[] d=c.doFinal(v.getBytes("UTF-8"));return Base64.encodeToString(c.getIV(),2)+":"+Base64.encodeToString(d,2);}catch(Exception e){return "";}}
 static String open(String v){try{String[] p=v.split(":");Cipher c=Cipher.getInstance("AES/GCM/NoPadding");
  c.init(Cipher.DECRYPT_MODE,key(),new GCMParameterSpec(128,Base64.decode(p[0],2)));return new String(c.doFinal(Base64.decode(p[1],2)),"UTF-8");}catch(Exception e){return "";}}
 static String token(Context c){return open(c.getSharedPreferences("k",0).getString("t",""));}
}
