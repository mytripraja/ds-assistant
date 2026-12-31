#!/bin/bash
set -eu
cd "$(dirname "$0")"
sdk=${DS_SDK:-/workspace/sdk}
export PATH="$sdk/android-15:$PATH"
jar="$sdk/android-35/android.jar"
out=$(mktemp -d)
java -jar "$sdk/ecj.jar" -proc:none -1.8 -bootclasspath "$jar:$sdk/android-15/core-lambda-stubs.jar" -d "$out" Review.java MiLamp.java
d8 --min-api 26 --lib "$jar" --output "$out" "$out"/app/ds/handoff/*.class
aapt2 link -I "$jar" --manifest AndroidManifest.xml -o "$out/base.apk"
(cd "$out" && zip -q base.apk classes.dex)
zipalign 4 "$out/base.apk" "$out/aligned.apk"
apksigner sign --ks "$sdk/ds.p12" --ks-pass file:"$sdk/pass" --out "$out/DS-Phone.apk" "$out/aligned.apk"
apksigner verify --verbose "$out/DS-Phone.apk"
cp "$out/DS-Phone.apk" /workspace/
