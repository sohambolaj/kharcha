1. Supabase SQL Editor: run schema.sql (skip if done), then migrate.sql.
   Authentication > Email: turn off "Confirm email" (testing only).
2. Local check: npm install, npm start, open http://localhost:3000
3. Push this folder to GitHub. Render > New Web Service: build "npm install", start "npm start".
4. Put your Render link (no trailing slash) in SITE in android/app/src/main/java/app/kharcha/Main.java. Push again.
5. GitHub > Actions > latest APK run > download kharcha-apk, unzip, install on phone.
6. Open the app, allow SMS, sign in. Done.

IF BLOCKED
- Play Protect blocks install: install by USB with "adb install app-debug.apk".
- SMS permission greyed out: Settings > Apps > Kharcha > menu > Allow restricted settings, then allow SMS.
- Reinstalling a newer build: uninstall the old one first.
