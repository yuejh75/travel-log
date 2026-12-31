#!/bin/bash
# 우분투 패키지: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-17-jdk-headless
# 서명 비밀번호는 KS_PASS, 키 파일은 KEY(기본 key.jks)로 받는다. 같은 키로 서명해야 덮어 설치할 수 있다.
set -euo pipefail
cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; O=$(mktemp -d); trap 'rm -r "$O"' EXIT
mkdir $O/c $O/assets
cp ../web/index.html ../web/mp4-muxer.js ../web/mp4-muxer.LICENSE $O/assets/
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $J -d $O/c src/kr/photovideo/app/*.java
(cd $O/c && dalvik-exchange --dex --min-sdk-version=26 --output=$O/classes.dex .)
aapt package -f -M AndroidManifest.xml -S res -A $O/assets -I $J -F $O/a.apk
(cd $O && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 $O/a.apk $O/b.apk
apksigner sign --ks "${KEY:-key.jks}" --ks-pass env:KS_PASS --out ../photo-video.apk $O/b.apk
rm -f ../photo-video.apk.idsig
