#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
TOOLS=${TOOLS:-$ANDROID_HOME/build-tools/35.0.0}
JAR=${JAR:-$ANDROID_HOME/platforms/android-35/android.jar}
mkdir -p build/res/drawable build/classes
mkdir -p -m 700 assinatura
cp site/192.png build/res/drawable/logo.png
"$TOOLS/aapt" package -f -M android/AndroidManifest.xml -S build/res -I "$JAR" -F build/base.apk
javac --release 8 -cp "$JAR" -d build/classes android/MainActivity.java
"$TOOLS/d8" --min-api 26 --lib "$JAR" --output build build/classes/pt/muletas/frota/*.class
(cd build && "$TOOLS/aapt" add base.apk classes.dex)
"$TOOLS/zipalign" -f 4 build/base.apk build/aligned.apk
if [ ! -f assinatura/app.jks ]; then
    openssl rand -hex 24 > assinatura/password
    keytool -genkeypair -alias frota -keyalg RSA -keysize 3072 -validity 10000 -dname CN=Muletas -keystore assinatura/app.jks -storepass:file assinatura/password
fi
"$TOOLS/apksigner" sign --ks assinatura/app.jks --ks-pass file:assinatura/password --out build/Muletas.apk build/aligned.apk
"$TOOLS/apksigner" verify --verbose build/Muletas.apk
