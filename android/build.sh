#!/bin/bash
# 우분투 패키지: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-17-jdk-headless
# 서명 비밀번호는 KS_PASS 환경 변수로 받는다. 업데이트 설치에는 같은 key.jks가 필요하다.
set -euo pipefail
cd "$(dirname "$0")"; J=/usr/lib/android-sdk/platforms/android-23/android.jar; O=$(mktemp -d)
cp ../index.html assets/
mkdir $O/c
javac -nowarn -encoding UTF-8 -source 8 -target 8 -bootclasspath $J -d $O/c src/kr/travellog/app/*.java
(cd $O/c && dalvik-exchange --dex --min-sdk-version=24 --output=$O/classes.dex .)
aapt package -f -M AndroidManifest.xml -S res -A assets -I $J -F $O/a.apk
(cd $O && aapt add a.apk classes.dex >/dev/null)
zipalign -f 4 $O/a.apk $O/b.apk
apksigner sign --ks key.jks --ks-pass env:KS_PASS --out ../travel-log.apk $O/b.apk
rm -f ../travel-log.apk.idsig; rm -r $O
