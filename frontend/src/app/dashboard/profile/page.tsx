"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { apiRequest, type UserProfile } from "@/lib/api";

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const token = sessionStorage.getItem("devtrack_token");
    if (!token) {
      router.replace("/login");
      return () => { active = false; };
    }
    apiRequest<UserProfile>("/users/me", { token })
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setFullName(data.full_name ?? "");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load your profile.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [router]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const token = sessionStorage.getItem("devtrack_token");
      const updated = await apiRequest<UserProfile>("/users/me", {
        method: "PATCH", token, body: { full_name: fullName.trim() },
      });
      setProfile(updated);
      setFullName(updated.full_name ?? "");
      setMessage("Your profile has been updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your changes.");
    } finally {
      setSaving(false);
    }
  }

  function signOut() {
    sessionStorage.removeItem("devtrack_token");
    router.replace("/login");
  }

  const initials = (profile?.full_name || profile?.email || "D")
    .split(/[\\s@._-]+/).filter(Boolean).slice(0, 2)
    .map((part) => part[0].toUpperCase()).join("");

  return (
    <main className="profile-page">
      <div className="profile-shell">
        <header className="profile-header">
          <Link href="/dashboard" className="profile-brand"><span>D</span> devtrack.</Link>
          <Link href="/dashboard" className="profile-back">← Back to dashboard</Link>
        </header>
        <section className="profile-card">
          <div className="profile-kicker">ACCOUNT SETTINGS</div>
          <h1>Your profile</h1>
          <p className="profile-intro">Manage the personal details associated with your DevTrack account.</p>
          {loading ? <p>Loading your account details…</p> : (
            <>
              <div className="profile-identity">
                <div className="profile-avatar">{initials || "D"}</div>
                <div><strong>{profile?.full_name || "Add your name"}</strong><span>{profile?.email}</span></div>
              </div>
              <form className="profile-form" onSubmit={saveProfile}>
                <label htmlFor="profileName">Full name</label>
                <input id="profileName" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} maxLength={120} />
                <label htmlFor="profileEmail">Email address</label>
                <input id="profileEmail" value={profile?.email ?? ""} readOnly disabled />
                <p className="profile-note">Your email address is used to sign in and cannot be changed here.</p>
                {error && <p className="auth-error" role="alert">{error}</p>}
                {message && <p className="profile-success" role="status">{message}</p>}
                <button className="primary-button" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
              </form>
              <div className="profile-security">
                <div><strong>Account security</strong><p>Your password remains private and is never displayed here.</p></div>
                <button type="button" className="profile-signout" onClick={signOut}>Sign out</button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
