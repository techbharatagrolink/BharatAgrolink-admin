"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Switch, Textarea } from "@/components/ui/form";
import { useToast } from "@/components/ui/toast";
import { saveHomeMarqueeAction } from "@/lib/actions/admin/home-editor";
import { cn } from "@/lib/utils";

/** Homepage continuous marquee strip settings (text + enable/disable toggle). */
export function HomeMarqueeCard({ marquee = "", enabled = true, canEdit = false, className = "" }) {
  const router = useRouter();
  const { notify } = useToast();
  const [text, setText] = useState(marquee);
  const [isEnabled, setIsEnabled] = useState(Boolean(enabled));
  const [busy, setBusy] = useState(false);

  const [synced, setSynced] = useState({ marquee, enabled });
  if (synced.marquee !== marquee || synced.enabled !== enabled) {
    setSynced({ marquee, enabled });
    setText(marquee);
    setIsEnabled(Boolean(enabled));
  }

  const items = String(text ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  async function save(nextText, nextEnabled) {
    setBusy(true);
    const result = await saveHomeMarqueeAction({ marquee: nextText, enabled: nextEnabled });
    setBusy(false);
    notify({
      message: result?.ok ? result.data?.message || "Saved." : result?.message || "Home marquee could not be saved.",
      tone: result?.ok ? "success" : "error",
    });
    if (result?.ok) {
      router.refresh();
    } else {
      setIsEnabled(Boolean(enabled));
    }
  }

  return (
    <Card className={className}>
      <CardHeader
        title="Home Marquee Banner"
        description="Scrolling announcement bar shown under the homepage navigation strip. Separate multiple messages with a comma."
        actions={
          <div className="flex items-center gap-3">
            <Badge tone={isEnabled ? "success" : "neutral"} dot>
              {isEnabled ? "Enabled" : "Disabled"}
            </Badge>
            <Switch
              checked={isEnabled}
              disabled={!canEdit || busy}
              label={isEnabled ? "Visible on homepage" : "Hidden on homepage"}
              onChange={(next) => {
                setIsEnabled(next);
                save(text, next);
              }}
            />
          </div>
        }
      />
      <CardBody>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save(text, isEnabled);
          }}
        >
          <Field
            label="Home Marquee Text"
            required={isEnabled}
            hint="Use commas (,) to separate announcements. Example: Get 3% Discount On Prepaid Payment., Get Free Delivery on Purchase Above ₹499., Fast Refunds & Easy Exchange., Free Agri Advisory."
          >
            {({ id }) => (
              <Textarea
                id={id}
                rows={2}
                value={text}
                disabled={!canEdit || busy}
                placeholder="Get 3% Discount On Prepaid Payment., Get Free Delivery on Purchase Above ₹499., Fast Refunds & Easy Exchange., Free Agri Advisory."
                onChange={(event) => setText(event.target.value)}
              />
            )}
          </Field>

          {items.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-ink-soft">Preview</p>
              <div
                className={cn(
                  "flex items-center gap-3 overflow-x-auto rounded-md bg-[#128a48] px-3 py-2 text-xs font-bold tracking-wide text-white",
                  !isEnabled && "opacity-45"
                )}
              >
                {items.map((item, idx) => (
                  <span key={`${idx}-${item}`} className="inline-flex shrink-0 items-center gap-3 whitespace-nowrap">
                    <span className="text-[#ffab0a]" aria-hidden>
                      +
                    </span>
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {canEdit && (
            <div>
              <Button type="submit" variant="primary" loading={busy}>
                Update
              </Button>
            </div>
          )}
        </form>
      </CardBody>
    </Card>
  );
}
