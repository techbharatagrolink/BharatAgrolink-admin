import { SettingsPage } from "@/components/admin/settings/settings-page";

export const metadata = { title: "Mobile App" };

export default function MobileAppSettingsPage() {
  return (
    <SettingsPage
      section="mobile"
      description="Update prompt and maintenance for the Android app. Older than the latest version: a “New update available” popup they can close. Older than the minimum: the same popup, or a must-update screen when Force update is on. The app acts on these from the version after 1.7.5."
    />
  );
}
