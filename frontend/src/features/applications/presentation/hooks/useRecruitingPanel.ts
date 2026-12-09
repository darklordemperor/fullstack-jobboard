"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";

export function useRecruitingPanel<T>(path: string) {
  const workspace = useRecruitingWorkspace();
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const key = [path, workspace?.ownerId, revision].join("/");
  useEffect(() => {
    let active = true;
    apiClient
      .get<{ data: T }>(path)
      .then((response) => {
        if (active) setResult({ key, data: response.data.data });
      })
      .catch(() => {
        if (active) setResult({ key, error: "Could not load this section." });
      });
    return () => {
      active = false;
    };
  }, [key, path]);
  async function submit(url: string, body: unknown, success: string) {
    setBusy(true);
    setNotice("");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      await apiClient.post(url, body);
      setNotice(success);
      return true;
    } catch (error) {
      setNotice(
        axios.isAxiosError(error)
          ? (error.response?.data?.message ?? "The request failed.")
          : "The request failed.",
      );
      return false;
    } finally {
      setBusy(false);
      setRevision((value) => value + 1);
    }
  }
  return {
    data: result?.key === key ? result.data : undefined,
    notice: notice || (result?.key === key ? result.error : "") || "",
    busy,
    submit,
    refresh: () => setRevision((value) => value + 1),
  };
}
