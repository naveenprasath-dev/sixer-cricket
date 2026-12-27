#!/bin/zsh
# Builds "Sixer Cricket.app" and installs it in /Applications.
set -e
cd "${0:A:h}"
A="build/Sixer Cricket.app"
rm -rf build; mkdir -p "$A"/Contents/{MacOS,Resources}
# Try each installed macOS SDK, newest first, until one matches the compiler.
built=
for sdk in "$(xcrun --show-sdk-path)" $(ls -d "$(xcode-select -p)"/SDKs/MacOSX*.*.sdk(N) | sort -rV); do
  if swiftc -O -sdk "$sdk" app/main.swift -o "$A"/Contents/MacOS/SixerCricket 2>build/error.log; then built=1; break; fi
done
[[ -n $built ]] || { cat build/error.log; exit 1; }
cp -R game "$A"/Contents/Resources/game
cp app/icon.icns "$A"/Contents/Resources/icon.icns
cat > "$A"/Contents/Info.plist <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleName</key><string>Sixer Cricket</string>
<key>CFBundleExecutable</key><string>SixerCricket</string>
<key>CFBundleIdentifier</key><string>local.sixercricket.game</string>
<key>CFBundleIconFile</key><string>icon</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.6</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>LSApplicationCategoryType</key><string>public.app-category.sports-games</string>
<key>NSHighResolutionCapable</key><true/>
</dict></plist>
P
codesign --force --sign - "$A"
rm -rf "/Applications/Sixer Cricket.app"
cp -R "$A" /Applications/
echo "Installed /Applications/Sixer Cricket.app"
