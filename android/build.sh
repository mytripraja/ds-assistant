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
model="${DS_MODEL:-$repo/../Qwen3-0.6B-Q4_K_M.gguf}"
echo "ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a  $model" | sha256sum -c -
mkdir -p bundle/assets/desk
cp "$model" bundle/assets/desk/model.gguf
cp "$repo/android/Qwen-LICENSE.txt" assets/
cp "$repo/android/NOTICE.txt" assets/
java -jar ecj.jar -proc:none -nowarn -1.8 -bootclasspath "$A:$B/core-lambda-stubs.jar" -classpath v.jar:j.jar -d classes "$repo"/android/*.java
d8 --min-api 33 --lib "$A" --output . $(find classes -name '*.class') v.jar j.jar
aapt2 link -I "$A" --manifest "$repo/android/AndroidManifest.xml" -A assets -o raw.apk
zip -q raw.apk classes.dex lib/arm64-v8a/*.so
(cd bundle && zip -0q ../raw.apk assets/desk/model.gguf)
zipalign -f 4 raw.apk aligned.apk
apksigner sign --ks ds.p12 --ks-pass file:pass --out DS.apk aligned.apk
apksigner verify --verbose DS.apk
