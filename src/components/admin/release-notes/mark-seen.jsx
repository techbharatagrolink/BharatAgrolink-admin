"use client";

import { useEffect } from "react";
import { releaseNotesSeenAction } from "@/lib/actions/admin/release-notes";

/** Opening the updates page clears the top-bar count. */
export function MarkSeen() {
  useEffect(() => {
    releaseNotesSeenAction().then(() => window.dispatchEvent(new Event("ba:updates-seen")));
  }, []);
  return null;
}
