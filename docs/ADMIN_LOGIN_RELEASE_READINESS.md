# Pankaj OS Admin Login Release Readiness

## Authentication

- The app uses one local demo account: username `admin`, password `demo@123`.
- Native session state is a marker in Expo SecureStore under `pankajOS.adminSession.v1`; web uses a separate localStorage key. Authentication does not read or write salon AsyncStorage.
- Expo Router guards the salon screens and modal; Settings logout removes the session marker. Direct route access is covered by the same tested guard policy.
- This is not production authentication. Credentials and authorization logic are embedded in the client and can be extracted or bypassed by modifying the app. SecureStore protects the native session marker at rest; it does not make the demo credentials or client-side authorization secure.

## Salon data and storage

The app's AsyncStorage keys are `services`, `workers`, `transactions`, `reports`, `dayClosed`, `settlements`, `expenses`, `appLanguage`, and `appTheme`. Login and logout leave these keys untouched. The preservation test exercises the complete key set.

Legacy service-name arrays are converted to service records without replacing their names. Known default services keep their existing default prices; legacy custom names without a stored price receive the existing fallback price of 100. Current-format records are normalized as before; historical report entries are not modified.

The current code has no separate persisted attendance key; earnings are calculated from transaction/report data. Existing day lifecycle behavior is unchanged: closing a day saves an aggregate report and removes raw transactions, while starting a new day removes the current settlements. Those transaction details and settlement entries are not archived in the report, so they are not available as historical detail after those actions. This is separate from authentication and was not changed in this audit.

## Android backup and permissions

- Android Auto Backup is enabled for package `com.ganeshm31.pankajhairsalonsdk54` (app version `1.0.0`).
- Legacy backup rules and Android 12+ cloud/device-transfer rules include the app database and shared preferences, and exclude the SecureStore preference file. Expo SecureStore 15.0.8 uses the `SecureStore` preference file.
- The Expo FileSystem plugin's legacy external-storage permissions and Expo's overlay permission are blocked. This also disables overlay-based error UI in native development builds. The PDF stays in the app documents directory and is not included by these backup rules. INTERNET and VIBRATE remain; the app's haptic tab uses VIBRATE.
- Backup restoration depends on Android version, device/account backup settings, user choice, available backup, and OS behavior. Reinstall recovery is not guaranteed. The excluded session marker means an administrator must sign in again after restoration.

## PDF audit

Native PDF export generates the localized report, saves it in app-private documents, opens it with an Android PDF viewer using a content URI, and falls back to the share sheet if no viewer can open it. Other native platforms use sharing; the web implementation uses `html2pdf.js`. PDF export does not access or modify salon storage. A manual device test is still needed for actual viewer and share-sheet behavior.

## Automated validation performed

- `npx tsc --noEmit` — passed.
- `npm run lint` — passed with no ESLint errors or warnings.
- `npx expo install --check` — dependencies are up to date for Expo SDK 54.
- Admin auth, route-guard, and service-migration tests — 6 passed.
- `npx expo export --platform android` — passed.
- `npx expo prebuild --platform android --no-install` — passed; generated manifest and backup rules were inspected, then the generated native directory was removed.
- EAS `preview` Android build — succeeded using the existing remote signing credentials for commit `8ae34d7`. [Download the APK](https://expo.dev/artifacts/eas/FBF7tMwN5iBbTlVrKsSSx9lOh3mrEapLcwGOZvHskAU.apk).
- `git diff --check` — passed.

The Node test command emits non-failing `MODULE_TYPELESS_PACKAGE_JSON` notices because TypeScript files are loaded with Node's experimental type stripping. The Expo package module mode was not changed to silence those notices.
EAS also warned that `cli.appVersionSource` is unset and will be required in the future; the current build completed successfully, so this unrelated build setting was left unchanged.

## Manual Android checks remaining

On a physical Android device, verify fresh login, invalid/empty credentials, restart session restoration, logout followed by system Back and direct protected-route navigation, Marathi/light/dark UI, PDF viewer and share fallback, and backup/restore with device backup enabled. No physical-device testing was performed for this audit.
