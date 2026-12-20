#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
repo=$PWD
cd "${DS_SDK:-/workspace/sdk}"
B=$PWD/android-15
A=$PWD/android-35/android.jar
export PATH="$B:$PATH"
mkdir -p classes assets/desk
cp "$repo"/dist/* assets/desk/
java -jar ecj.jar -proc:none -nowarn -1.8 -bootclasspath "$A:$B/core-lambda-stubs.jar" -classpath v.jar:j.jar -d classes "$repo"/android/*.java
d8 --min-api 33 --lib "$A" --output . $(find classes -name '*.class') v.jar j.jar
aapt2 link -I "$A" --manifest "$repo/android/AndroidManifest.xml" -A assets -o raw.apk
zip -q raw.apk classes.dex lib/arm64-v8a/*.so
zipalign -f 4 raw.apk aligned.apk
apksigner sign --ks ds.p12 --ks-pass file:pass --out DS.apk aligned.apk
apksigner verify --verbose DS.apk
