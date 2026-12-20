# DS for Android · personal test build

Android 13+ ARM64. This build embeds the web app, Vosk and a small English model. No Internet permission. Phone and browser vaults are independent. Export an encrypted backup before switching installations or signing keys. Use Setup to import the backup in a fresh vault. Temporary notes do not transfer.

Enable wake listening from Today while the app is visible. Grant microphone and notification permissions, then tap again after each prompt. Say Hey DS, Hi DS or Hello DS and pause. A visible notification allows stopping. Listening pauses after a wake, then resumes until stopped or interrupted by Android. With Today unlocked and visible, speak the command next. Otherwise open DS via the notification, unlock and tap Listen. Do not rely on the listener for critical alarms. Recognition availability, battery restrictions and false triggers depend on the device. Android local dictation requires installed speech packs. Set alarms through Clock and check them there.

Use Android Share with selected plain text. Check the content before filing. Notification previews are optional. See the setup guide before granting notification access. External mail apps, Google searches, and files saved to cloud providers have their own privacy settings. Gmail web handoff puts approved content in the compose URL and may be recorded in browser history. Use the ordinary mail composer to avoid that URL.

## Build on Linux
Use an isolated DS_SDK directory outside this checkout. Unpack Android SDK platform 35 to android-35 and build tools 35 to android-15. Add Eclipse ECJ 3.38.0 as ecj.jar. Obtain Maven Central org.vosk via com.alphacephei:vosk-android:0.3.75 and net.java.dev.jna:jna:5.18.1 AARs as v.aar and j.aar. Extract classes.jar from each as v.jar and j.jar, and both jni/arm64-v8a/*.so into lib/arm64-v8a. Extract https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip under assets. Include NOTICE.txt and Apache 2.0 LICENSE.txt there. Use your own ds.p12 and a protected password file named pass in DS_SDK. Run bash android/build.sh from the repository. It creates DS.apk in DS_SDK. Keep signing keys outside version control.

No emulator or hardware test has been performed. Verify installation, unlocking, microphone shutdown, Android share, and file export with sample data first.

Version 1.2 embeds the Qwen3 model in the APK. Set DS_MODEL to the absolute path of the GGUF in SETUP.md when building. The build verifies the digest and adds the file without compression. Vosk provides English recognition, and Android provides offline Tamil dictation and local TTS. Only enable scheduled meal notifications once per device to avoid duplicate calendar alerts.
