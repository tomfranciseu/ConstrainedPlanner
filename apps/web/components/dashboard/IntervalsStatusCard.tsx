"use client";

import { useState } from "react";
import { Button, Chip, Input, Label, Spinner, TextField } from "@heroui/react";

import { DashboardAccordionSection } from "./DashboardAccordionSection";

import {
  getIntervalsStatus,
  saveIntervalsConnection,
  syncIntervals,
  userSafeMessage,
} from "@/lib/api/client";
import type {
  IntervalsAuthModeDto,
  IntervalsStatusDto,
  IntervalsSyncResultDto,
} from "@/lib/api/types";

type IntervalsStatusCardProps = {
  initialStatus: IntervalsStatusDto | null;
  onSyncComplete?: () => void;
};

const AUTH_MODE_LABELS: Record<IntervalsAuthModeDto, string> = {
  api_key: "API key",
  bearer_token: "Access token",
};

export function IntervalsStatusCard({
  initialStatus,
  onSyncComplete,
}: IntervalsStatusCardProps) {
  const [status, setStatus] = useState(initialStatus);
  const [authMode, setAuthMode] = useState<IntervalsAuthModeDto>(
    initialStatus?.authMode ?? "api_key",
  );
  const [externalAthleteId, setExternalAthleteId] = useState(
    initialStatus?.externalAthleteId ?? "",
  );
  const [apiKey, setApiKey] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [syncResult, setSyncResult] = useState<IntervalsSyncResultDto | null>(null);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSaveNotice(null);

    const result = await saveIntervalsConnection({
      externalAthleteId,
      authMode,
      ...(authMode === "api_key" ? { apiKey } : { accessToken }),
    });

    setSaving(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    setStatus(result.data);
    setAuthMode(result.data.authMode ?? authMode);
    setExternalAthleteId(result.data.externalAthleteId ?? externalAthleteId);
    setApiKey("");
    setAccessToken("");
    setSaveNotice("Credentials saved and verified with Intervals.icu.");
  }

  async function handleSync() {
    setSyncing(true);
    setError(null);
    setSyncResult(null);

    const result = await syncIntervals(90);
    setSyncing(false);

    if (!result.ok) {
      setError(userSafeMessage(result.error));
      return;
    }

    setSyncResult(result.data);
    const statusResult = await getIntervalsStatus();
    if (statusResult.ok) {
      setStatus(statusResult.data);
    }
    onSyncComplete?.();
  }

  const credentialHint =
    status?.credentialSource === "database"
      ? "Stored encrypted in the database."
      : status?.credentialSource === "environment"
        ? "Loaded from server environment variables."
        : null;

  const connectionChip = (
    <Chip size="sm" variant={status?.connected ? "secondary" : "tertiary"}>
      {status?.connected ? "Connected" : "Not connected"}
    </Chip>
  );

  return (
    <DashboardAccordionSection
      id="intervals"
      title="Intervals.icu"
      description="Connect your account and import recent completed activities"
      titleExtra={connectionChip}
    >
      {status?.lastSyncAt ? (
        <p className="text-default-500 text-xs">
          Last sync: {new Date(status.lastSyncAt).toLocaleString()}
        </p>
      ) : (
        <p className="text-default-500 text-xs">Never synced</p>
      )}
      {credentialHint ? (
        <p className="text-default-500 text-xs">{credentialHint}</p>
      ) : null}

      <form
        className="flex flex-col gap-3 rounded-lg border border-default-200 bg-default-50/50 p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void handleSave();
          }}
        >
          <p className="text-sm font-medium">Connection settings</p>
          <p className="text-default-500 text-xs">
            In Intervals.icu, open Settings → Developer to create an API key. Your athlete id
            appears in the profile URL (e.g.{" "}
            <span className="font-mono">intervals.icu/athlete/i123456</span>).
          </p>

          <TextField>
            <Label>Athlete id</Label>
            <Input
              name="externalAthleteId"
              placeholder="i123456"
              value={externalAthleteId}
              onChange={(event) => setExternalAthleteId(event.target.value)}
              autoComplete="off"
            />
          </TextField>

          <div className="flex flex-col gap-1">
            <Label>Authentication</Label>
            <select
              className="border-default-200 bg-surface text-foreground rounded-lg border px-3 py-2 text-sm"
              value={authMode}
              onChange={(event) =>
                setAuthMode(event.target.value as IntervalsAuthModeDto)
              }
            >
              <option value="api_key">{AUTH_MODE_LABELS.api_key}</option>
              <option value="bearer_token">{AUTH_MODE_LABELS.bearer_token}</option>
            </select>
          </div>

          {authMode === "api_key" ? (
            <TextField>
              <Label>API key</Label>
              <Input
                name="apiKey"
                type="password"
                placeholder={
                  status?.connected && status.credentialSource === "database"
                    ? "Enter a new key to replace the saved one"
                    : "Paste your Intervals.icu API key"
                }
                value={apiKey}
                onChange={(event) => setApiKey(event.target.value)}
                autoComplete="off"
              />
            </TextField>
          ) : (
            <TextField>
              <Label>Access token</Label>
              <Input
                name="accessToken"
                type="password"
                placeholder={
                  status?.connected && status.credentialSource === "database"
                    ? "Enter a new token to replace the saved one"
                    : "Paste your Intervals.icu access token"
                }
                value={accessToken}
                onChange={(event) => setAccessToken(event.target.value)}
                autoComplete="off"
              />
            </TextField>
          )}

          <Button type="submit" isDisabled={saving || !externalAthleteId.trim()}>
            {saving ? (
              <>
                <Spinner size="sm" />
                Saving…
              </>
            ) : (
              "Save credentials"
            )}
          </Button>
      </form>

      {saveNotice ? (
          <p className="rounded-lg border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-900">
            {saveNotice}
          </p>
      ) : null}

      <Button
        data-testid="intervals-sync-button"
          onPress={handleSync}
          isDisabled={syncing || !status?.connected}
        >
          {syncing ? (
            <>
              <Spinner size="sm" />
              Syncing…
            </>
          ) : (
            "Sync Intervals.icu"
          )}
      </Button>

      {syncResult ? (
          <p className="rounded-lg border border-success-200 bg-success-50 px-3 py-2 text-sm text-success-900">
            Imported {syncResult.imported}, updated {syncResult.updated}, skipped{" "}
            {syncResult.skipped}.
          </p>
      ) : null}

      {error ? (
        <p className="rounded-lg border border-danger-200 bg-danger-50 px-3 py-2 text-sm text-danger-800">
          {error}
        </p>
      ) : null}
    </DashboardAccordionSection>
  );
}
