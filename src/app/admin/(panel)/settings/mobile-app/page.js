import { SettingsPage } from "@/components/admin/settings/settings-page";

export const metadata = { title: "App Update & Maintenance" };

export default function MobileAppSettingsPage() {
  return (
    <SettingsPage
      section="mobile"
      description="For the Android app. Latest app version: anyone on an older version gets a “New update available” popup they can close, and Update now installs it inside the app. Minimum app version: below it, the same popup; with Force update on, they cannot use the app until they update. Maintenance mode: the app shows only your message. Set a version only after Play has published it. The popup and the in-app update start with app 1.7.6; maintenance and force update already work in 1.7.5."
    />
  );
}
