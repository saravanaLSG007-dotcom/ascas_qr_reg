import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Calendar, Check, CheckCircle2, LoaderCircle, Printer, UserRound } from "lucide-react";
import { registerPatient } from "./api";
import { calculateAge, getFullName } from "./validation";

const BRANCH = "Kodambakkam";
const TITLE_OPTIONS = ["Mr", "Mrs", "Miss"];
const PURPOSE_OPTIONS = ["General", "AN", "Fertility", "Gynecology"];
const GENDER_OPTIONS = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Other" },
  { value: "decline", label: "Decline to State" },
];
const BLOOD_GROUP_OPTIONS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const REFERRAL_SOURCES = [
  { value: "Google", label: "Source Google" },
  { value: "Instagram", label: "Instagram" },
  { value: "Facebook", label: "Facebook" },
  { value: "YouTube", label: "YouTube" },
  { value: "Friends", label: "Friends" },
  { value: "Neighbour", label: "Neighbour" },
  { value: "Relatives", label: "Relatives" },
  { value: "Doctor", label: "Doctor" },
  { value: "Existing Patient", label: "Existing Patient" },
  { value: "Others", label: "Others" },
];

const EMPTY_PATIENT = {
  title: "Mr",
  purpose: "General",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  gender: "male",
  dateOfBirth: "",
  bloodGroup: "",
  areaOfResidency: "",
  referralSource: "Google",
};

const EMPTY_PARTNER = {
  title: "Mrs",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  gender: "female",
  dateOfBirth: "",
  bloodGroup: "",
  areaOfResidency: "",
};

function todayString() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formatDateDisplay(value) {
  if (!value) return "";
  const parts = String(value).split("-");
  if (parts.length !== 3) return value;
  const [year, month, day] = parts;
  return `${day}-${month}-${year}`;
}

function encodeReceipt(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  bytes.forEach((b) => { binary += String.fromCharCode(b); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeReceiptFromHash(hash) {
  if (!hash || !hash.startsWith("#receipt=")) return null;
  try {
    const raw = hash.slice("#receipt=".length);
    const padded = raw.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (raw.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    if (!parsed || typeof parsed !== "object" || (!parsed.n && !parsed.p)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function AscasBadge({ size = "md" }) {
  const sizeClass =
    size === "lg"
      ? "h-20 w-20 ring-4 ring-rose-200/60"
      : size === "sm"
        ? "h-6 w-6 ring-1 ring-rose-200"
        : "h-10 w-10 sm:h-12 sm:w-12 ring-2 ring-rose-200";
  return (
    <img
      src="/ascas-logo.jpg"
      alt="ASCAS Fertility & Women's Centre logo"
      className={`shrink-0 rounded-full bg-white object-cover shadow-sm ${sizeClass}`}
    />
  );
}

function ReceiptView({ receipt, onBack }) {
  return <section className="mx-auto max-w-md overflow-hidden rounded-2xl border border-border bg-white shadow-card">
    <div className="bg-gradient-to-br from-[#6B1D2F] via-[#7C2238] to-[#541523] px-6 py-7 text-center text-white">
      <div className="mx-auto flex justify-center">
        <AscasBadge size="lg" />
      </div>
      <h1 className="mt-3 text-xl font-semibold tracking-wide text-white">ASCAS</h1>
      <p className="mt-0.5 text-xs font-medium uppercase tracking-[0.2em] text-rose-200">FERTILITY &amp; WOMEN&apos;S CENTRE</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
          Patient Registration
        </span>
      </div>
    </div>

    <div className="p-6">
      <div className="divide-y divide-rose-100 rounded-xl border border-border bg-secondary/40 text-sm">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <span className="text-muted-foreground">Patient</span>
          <span className="text-right font-semibold text-foreground">{receipt.n || "—"}</span>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <span className="text-muted-foreground">Patient ID</span>
          <span className="rounded-md bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-primary ring-1 ring-rose-200">{receipt.p || "—"}</span>
        </div>
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <span className="text-muted-foreground">Centre</span>
          <span className="text-right font-medium text-foreground">ASCAS Fertility &amp; Women&apos;s Centre</span>
        </div>
      </div>

      <p className="mt-4 text-center text-xs leading-5 text-muted-foreground">
        Keep your Patient ID handy for future consultations at ASCAS Fertility &amp; Women&apos;s Centre.
      </p>

      <div className="mt-5 grid grid-cols-1 gap-2.5 print:hidden">
        <button type="button" onClick={() => window.print()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-3 text-sm font-semibold text-brand-dark transition hover:bg-secondary">
          <Printer size={16} /> Print / Save
        </button>
      </div>
      <button type="button" onClick={onBack} className="mt-2.5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:opacity-95 print:hidden">
        <ArrowLeft size={16} /> Back to Registration
      </button>
    </div>
  </section>;
}

function idempotencyKey() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function makePatientPayload(form, fallbackPurpose = "General", fallbackReferral = undefined) {
  const fullName = getFullName(form.title, form.firstName, form.lastName);
  return {
    title: form.title,
    purpose: form.purpose || fallbackPurpose,
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    full_name: fullName,
    age: form.dateOfBirth ? Number(calculateAge(form.dateOfBirth)) : undefined,
    branch: BRANCH,
    date_of_birth: form.dateOfBirth || undefined,
    gender: form.gender || undefined,
    phone: form.phone.replace(/\D/g, ""),
    email: form.email.trim() || undefined,
    blood_group: form.bloodGroup || undefined,
    area_of_residency: form.areaOfResidency.trim() || undefined,
    referral_source: form.referralSource || fallbackReferral || undefined,
  };
}

function validateSinglePatient(form, { comparePhone = "" } = {}) {
  const errors = {};
  const phone = form.phone.replace(/\D/g, "");
  if (!form.title || !TITLE_OPTIONS.includes(form.title)) errors.title = "Title is required.";
  if (!form.firstName.trim()) errors.firstName = "First name is required.";
  if (!form.lastName.trim()) errors.lastName = "Last name is required.";
  if (!phone) {
    errors.phone = "WhatsApp mobile number is required.";
  } else if (!/^[6-9]\d{9}$/.test(phone)) {
    errors.phone = "Enter a valid 10-digit mobile number.";
  } else if (comparePhone && phone === comparePhone) {
    errors.phone = "Second patient mobile number must be different from Patient 1.";
  }
  if (form.dateOfBirth && form.dateOfBirth > todayString()) {
    errors.dateOfBirth = "Date of birth cannot be in the future.";
  }
  if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  return errors;
}

function Field({ label, error, className = "", children }) {
  return <label className={`grid gap-1.5 text-sm font-medium text-brand-dark ${className}`}>
    <span>{label}</span>{children}{error && <span className="text-xs font-normal text-rose-600">{error}</span>}
  </label>;
}

function TextInput({ value, onChange, type = "text", ...props }) {
  return <input type={type} value={value ?? ""} onChange={(event) => onChange(event.target.value)} {...props}
    className={`min-h-12 w-full rounded-lg border border-border bg-white px-3 py-2.5 text-base text-foreground shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15 sm:min-h-11 sm:text-sm ${props.className || ""}`} />;
}

function DateOfBirthInput({ value, onChange, max }) {
  const nativeInputRef = useRef(null);
  const openPicker = () => {
    const input = nativeInputRef.current;
    if (!input) return;
    if (typeof input.showPicker === "function") {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback to focus/click below
      }
    }
    input.focus();
    input.click();
  };

  return (
    <div className="relative">
      <input
        type="text"
        readOnly
        value={formatDateDisplay(value)}
        placeholder="dd-mm-yyyy"
        onClick={openPicker}
        className="min-h-12 w-full cursor-pointer rounded-lg border border-border bg-white py-2.5 pl-3 pr-10 text-base text-foreground shadow-sm outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/15 sm:min-h-11 sm:text-sm"
      />
      <button
        type="button"
        onClick={openPicker}
        aria-label="Open date picker"
        className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-primary"
      >
        <Calendar size={16} />
      </button>
      <input
        ref={nativeInputRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        max={max}
        value={value || ""}
        onChange={(event) => onChange(event.target.value)}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
      />
    </div>
  );
}

function PatientFields({ value, onChange, errors, isPartner = false }) {
  const set = (key, next) => onChange({ ...value, [key]: next });
  const calculatedAge = value.dateOfBirth ? `${calculateAge(value.dateOfBirth)} years` : "";

  return <div className="grid gap-4">
    {/* Row 1: Title (and Purpose for Patient 1 only) */}
    <div className={`grid gap-4 ${isPartner ? "sm:grid-cols-2" : "sm:grid-cols-2"}`}>
      <Field label="Title *" error={errors.title}>
        <select value={value.title} onChange={(event) => set("title", event.target.value)} className="form-control">
          {TITLE_OPTIONS.map((title) => <option key={title} value={title}>{title}</option>)}
        </select>
      </Field>
      {!isPartner && (
        <Field label="Purpose">
          <select value={value.purpose} onChange={(event) => set("purpose", event.target.value)} className="form-control">
            {PURPOSE_OPTIONS.map((purpose) => <option key={purpose} value={purpose}>{purpose}</option>)}
          </select>
        </Field>
      )}
    </div>

    {/* Row 2: First Name, Last Name */}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="First Name *" error={errors.firstName}>
        <TextInput
          value={value.firstName}
          onChange={(next) => set("firstName", next.replace(/[^\p{L}\p{M} '-]/gu, ""))}
          placeholder="Enter Patient First Name"
          autoComplete="given-name"
        />
      </Field>
      <Field label="Last Name *" error={errors.lastName}>
        <TextInput
          value={value.lastName}
          onChange={(next) => set("lastName", next.replace(/[^\p{L}\p{M} '-]/gu, ""))}
          placeholder="Enter Patient Last Name"
          autoComplete="family-name"
        />
      </Field>
    </div>

    {/* Row 3: Email, WhatsApp Mobile Number */}
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Email" error={errors.email}>
        <div className="flex min-h-12 w-full items-center overflow-hidden rounded-lg border border-border bg-white shadow-sm transition focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:min-h-11">
          <span className="flex h-full items-center border-r border-border bg-secondary px-3 text-base font-medium text-brand-dark sm:text-sm">@</span>
          <input
            type="email"
            value={value.email ?? ""}
            onChange={(event) => set("email", event.target.value)}
            placeholder="Enter Patient Mail ID"
            autoComplete="email"
            className="min-h-12 w-full bg-transparent px-3 py-2.5 text-base text-slate-900 outline-none placeholder:text-slate-400 sm:min-h-11 sm:text-sm"
          />
        </div>
      </Field>
      <Field label="WhatsApp Mobile Number *" error={errors.phone}>
        <TextInput
          type="tel"
          inputMode="numeric"
          maxLength={10}
          value={value.phone}
          onChange={(next) => set("phone", next.replace(/\D/g, "").slice(0, 10))}
          placeholder="Enter Patient Mobile Number"
          autoComplete="tel"
        />
      </Field>
    </div>

    {/* Row 4: Gender, Date of Birth, Age */}
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Gender">
        <select value={value.gender} onChange={(event) => set("gender", event.target.value)} className="form-control">
          {GENDER_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </Field>
      <Field label="Date of Birth" error={errors.dateOfBirth}>
        <DateOfBirthInput
          value={value.dateOfBirth}
          max={todayString()}
          onChange={(next) => set("dateOfBirth", next)}
        />
      </Field>
      <Field label="Age">
        <TextInput
          type="text"
          value={calculatedAge}
          onChange={() => {}}
          placeholder="Auto-calculated"
          readOnly
          className="bg-slate-50/70 text-slate-700"
        />
      </Field>
    </div>

    {/* Row 5: Blood Group, Area of Residence (and Doctor Referral for Patient 1 only) */}
    <div className={`grid gap-4 ${isPartner ? "sm:grid-cols-2" : "sm:grid-cols-3"}`}>
      <Field label="Blood Group">
        <select value={value.bloodGroup} onChange={(event) => set("bloodGroup", event.target.value)} className="form-control">
          <option value="">Select Blood Group</option>
          {BLOOD_GROUP_OPTIONS.map((group) => <option key={group} value={group}>{group}</option>)}
        </select>
      </Field>
      <Field label="Area of Residence">
        <TextInput
          value={value.areaOfResidency}
          onChange={(next) => set("areaOfResidency", next)}
          placeholder="Enter Patient Area of Residence"
        />
      </Field>
      {!isPartner && (
        <Field label="Doctor Referral">
          <select value={value.referralSource} onChange={(event) => set("referralSource", event.target.value)} className="form-control">
            {REFERRAL_SOURCES.map((source) => <option key={source.value} value={source.value}>{source.label}</option>)}
          </select>
        </Field>
      )}
    </div>
  </div>;
}

function buildSummaryRows(record, fallback = {}, includeShared = true) {
  const genderValue = record?.gender || fallback.gender || "";
  const genderLabel = GENDER_OPTIONS.find((opt) => opt.value === genderValue)?.label || genderValue || "—";
  const referralValue = record?.referral_source || fallback.referral_source || "";
  const referralLabel = REFERRAL_SOURCES.find((opt) => opt.value === referralValue)?.label || referralValue || "—";
  const dobValue = record?.date_of_birth || fallback.date_of_birth || "";
  const ageNum = record?.age ?? fallback.age;
  const ageValue = dobValue ? `${calculateAge(dobValue)} years` : (ageNum !== undefined && ageNum !== "" ? `${ageNum} years` : "—");
  const rows = [
    { label: "Patient Name", value: record?.full_name || fallback.full_name || "—" },
    ...(includeShared ? [{ label: "Purpose", value: record?.purpose || fallback.purpose || "—" }] : []),
    { label: "WhatsApp Mobile", value: record?.phone || fallback.phone || "—" },
    { label: "Email", value: record?.email || fallback.email || "—" },
    { label: "Gender", value: genderLabel },
    { label: "Date of Birth", value: dobValue ? formatDateDisplay(dobValue) : "—" },
    { label: "Age", value: ageValue },
    { label: "Blood Group", value: record?.blood_group || fallback.blood_group || "—" },
    { label: "Area of Residence", value: record?.area_of_residency || fallback.area_of_residency || "—" },
    ...(includeShared ? [{ label: "Doctor Referral", value: referralLabel }] : []),
  ];
  return rows;
}

function App() {
  const initialReceipt = decodeReceiptFromHash(typeof window !== "undefined" ? window.location.hash : "");
  const [screen, setScreen] = useState(initialReceipt ? "receipt" : "registration");
  const [receiptData, setReceiptData] = useState(initialReceipt);
  const [patient, setPatient] = useState({ ...EMPTY_PATIENT });
  const [partner, setPartner] = useState({ ...EMPTY_PARTNER });
  const [coupleStep, setCoupleStep] = useState(1);
  const [patientOneDone, setPatientOneDone] = useState(false);
  const [errors, setErrors] = useState({});
  const [partnerErrors, setPartnerErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [website, setWebsite] = useState("");
  const registrationKey = useRef(null);
  const resultRef = useRef(result);
  resultRef.current = result;

  const isFertility = patient.purpose === "Fertility";

  const clearFormState = () => {
    setErrors({});
    setPartnerErrors({});
    setMessage("");
    setResult(null);
    setWebsite("");
    setCoupleStep(1);
    setPatientOneDone(false);
    registrationKey.current = null;
  };

  useEffect(() => {
    const basePath = `${window.location.pathname}${window.location.search}`;
    const initialParsed = decodeReceiptFromHash(window.location.hash);
    if (initialParsed) {
      window.history.replaceState({ screen: "receipt" }, "", window.location.hash);
    } else if (!window.history.state?.screen) {
      window.history.replaceState({ screen: "registration" }, "", basePath);
    }

    const syncFromHistory = () => {
      const parsed = decodeReceiptFromHash(window.location.hash);
      if (parsed) {
        setReceiptData(parsed);
        setScreen("receipt");
        return;
      }
      const nextScreen = window.history.state?.screen;
      setReceiptData(null);
      if (nextScreen === "confirmation" && resultRef.current) {
        setScreen("confirmation");
      } else {
        clearFormState();
        setScreen("registration");
      }
    };

    window.addEventListener("popstate", syncFromHistory);
    window.addEventListener("hashchange", syncFromHistory);
    return () => {
      window.removeEventListener("popstate", syncFromHistory);
      window.removeEventListener("hashchange", syncFromHistory);
    };
  }, []);

  const resetToRegistration = () => {
    window.history.replaceState({ screen: "registration" }, "", `${window.location.pathname}${window.location.search}`);
    setReceiptData(null);
    clearFormState();
    setPatient({ ...EMPTY_PATIENT });
    setPartner({ ...EMPTY_PARTNER });
    setScreen("registration");
  };

  const handlePatientChange = (next) => {
    setPatient(next);
    setMessage("");
    if (next.purpose !== "Fertility" && coupleStep === 2) {
      setCoupleStep(1);
    }
  };

  const goToSecondPatient = () => {
    const nextErrors = validateSinglePatient(patient);
    setErrors(nextErrors);
    setMessage("");
    if (Object.keys(nextErrors).length) return;
    setPatientOneDone(true);
    setCoupleStep(2);
  };

  const submitRegistration = async (event) => {
    event.preventDefault();
    if (isFertility && coupleStep === 1) {
      goToSecondPatient();
      return;
    }

    const nextErrors = validateSinglePatient(patient);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      setCoupleStep(1);
      setMessage("");
      return;
    }

    let partnerPayload = null;
    if (isFertility) {
      const nextPartnerErrors = validateSinglePatient(partner, {
        comparePhone: patient.phone.replace(/\D/g, ""),
      });
      setPartnerErrors(nextPartnerErrors);
      if (Object.keys(nextPartnerErrors).length) {
        setMessage("");
        return;
      }
      partnerPayload = makePatientPayload(partner, patient.purpose, patient.referralSource);
    } else {
      setPartnerErrors({});
    }

    setMessage("");
    setBusy(true);
    try {
      registrationKey.current ||= idempotencyKey();
      const payload = makePatientPayload(patient);
      const response = await registerPatient({
        patient: payload,
        partner: partnerPayload,
        website,
      }, registrationKey.current);
      setResult({
        type: "registration",
        ...response.data,
        submitted: payload,
        submittedPartner: partnerPayload,
      });
      window.history.replaceState({ screen: "confirmation" }, "", "#confirmation");
      setScreen("confirmation");
    } catch (error) {
      setMessage(error.message || "Registration could not be completed.");
    } finally {
      setBusy(false);
    }
  };

  const mainPatient = result?.patient;
  const secondPatient = result?.partner;
  const isCoupleResult = Boolean(secondPatient || result?.submittedPartner);
  const summaryRows = buildSummaryRows(mainPatient, result?.submitted || {}, true);
  const partnerSummaryRows = isCoupleResult ? buildSummaryRows(secondPatient, result?.submittedPartner || {}, false) : [];

  return <div className="min-h-screen overflow-x-hidden bg-background text-foreground">
    <header className="border-b border-border bg-secondary/70">
      <div className="mx-auto flex min-h-16 max-w-6xl items-center justify-between gap-2.5 px-3.5 py-2.5 sm:min-h-20 sm:gap-4 sm:px-8 sm:py-3">
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
          <AscasBadge />
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold leading-tight tracking-tight text-brand-dark sm:text-lg">ASCAS <span className="text-primary">Fertility &amp; Women&apos;s Centre</span></div>
            <div className="truncate text-[10px] font-medium uppercase tracking-[0.1em] text-brand-dark/70 sm:text-xs sm:tracking-[0.12em]">Valasaravakkam · Vadapalani</div>
          </div>
        </div>
        {screen !== "registration" && <button onClick={resetToRegistration} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-white px-2.5 text-xs font-medium text-brand-dark hover:bg-secondary sm:gap-2 sm:px-3 sm:text-sm print:hidden"><ArrowLeft size={15} /> <span className="hidden xs:inline sm:inline">New Registration</span><span className="sm:hidden">New</span></button>}
      </div>
    </header>

    <main className="mx-auto w-full max-w-6xl px-3.5 py-5 sm:px-8 sm:py-10">
      {screen === "registration" && <section className="mx-auto max-w-4xl">
        <div className="mb-4 sm:mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary sm:text-sm">
            {isFertility ? "Fertility couple registration" : "Patient registration"}
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {isFertility ? "Create Couple Patient Record" : "Patient details"}
          </h1>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground sm:mt-2 sm:text-sm sm:leading-6">
            {isFertility
              ? "Complete Patient 1 and Patient 2 records to generate a linked couple registration at ASCAS Fertility & Women's Centre."
              : "Fields and patient matching follow the ASCAS Fertility & Women's Centre registration workflow. The clinic backend validates and saves the record."}
          </p>
        </div>

        <form onSubmit={submitRegistration} className="rounded-xl border border-border bg-card p-4 shadow-card sm:rounded-2xl sm:p-8" noValidate>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="flex items-center gap-2 border-l-4 border-primary pl-3 text-base font-semibold text-foreground">
              <UserRound size={18} className="text-primary" />
              {isFertility ? (coupleStep === 1 ? "Patient 1 details" : "Patient 2 details") : "Patient details"}
            </h2>
            {isFertility && (
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                <button
                  type="button"
                  onClick={() => setCoupleStep(1)}
                  className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:min-h-0 ${
                    patientOneDone && coupleStep === 2
                      ? "bg-emerald-500 text-white hover:bg-emerald-600"
                      : coupleStep === 1
                        ? "bg-brand-dark text-white"
                        : "bg-secondary text-brand-dark hover:bg-rose-100"
                  }`}
                >
                  Patient 1
                  {patientOneDone && coupleStep === 2 && <Check size={14} strokeWidth={2.5} />}
                </button>
                <button
                  type="button"
                  onClick={() => { if (coupleStep === 2 || patientOneDone) goToSecondPatient(); }}
                  className={`inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition sm:min-h-0 ${
                    coupleStep === 2
                      ? "bg-brand-dark text-white"
                      : patientOneDone
                        ? "bg-secondary text-brand-dark hover:bg-rose-100"
                        : "cursor-not-allowed bg-slate-100 text-slate-400"
                  }`}
                >
                  Patient 2
                </button>
              </div>
            )}
          </div>

          {(!isFertility || coupleStep === 1) ? (
            <PatientFields value={patient} onChange={handlePatientChange} errors={errors} />
          ) : (
            <PatientFields value={partner} onChange={(next) => { setPartner(next); setMessage(""); }} errors={partnerErrors} isPartner />
          )}

          <input className="hidden" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(event) => setWebsite(event.target.value)} />
          {message && <div role="alert" className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 sm:mt-6">{message}</div>}

          <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-border pt-5 sm:mt-8 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-6">
            {isFertility && coupleStep === 2 ? (
              <button
                type="button"
                onClick={() => setCoupleStep(1)}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-white px-5 text-sm font-semibold text-brand-dark transition hover:bg-secondary sm:min-h-11 sm:w-auto"
              >
                <ArrowLeft size={16} /> Back to Patient 1
              </button>
            ) : <span className="hidden sm:block" />}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-11 sm:w-auto"
            >
              {busy && <LoaderCircle size={16} className="animate-spin" />}
              {isFertility
                ? (coupleStep === 1 ? "Go To Second Patient Record" : "Create Patient Record")
                : "Submit Registration"}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
      </section>}

      {screen === "receipt" && receiptData && <ReceiptView receipt={receiptData} onBack={resetToRegistration} />}

      {screen === "confirmation" && result && <section className="mx-auto max-w-2xl rounded-xl border border-border bg-card p-5 text-center shadow-card sm:rounded-2xl sm:p-10">
        <span className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-secondary text-primary sm:mb-4 sm:h-14 sm:w-14"><CheckCircle2 size={28} /></span>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary sm:text-sm">ASCAS Fertility &amp; Women&apos;s Centre confirmation</p>
        <h1 className="mt-2 text-xl font-semibold text-foreground sm:text-3xl">
          {isCoupleResult ? "Couple registration complete" : "Registration complete"}
        </h1>
        <p className="mt-2 text-xs leading-5 text-muted-foreground sm:mt-3 sm:text-sm sm:leading-6">
          {isCoupleResult
            ? "Both patient records were created and linked under a couple registration at ASCAS Fertility & Women's Centre."
            : "The patient record was created or matched by ASCAS Fertility & Women's Centre."}
        </p>

        {isCoupleResult ? (
          <div className="mt-5 grid gap-2.5 sm:mt-6 sm:gap-3">
            <div className="rounded-xl border border-border bg-secondary/70 px-4 py-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-dark/70">Couple ID</p>
              <p className="mt-1 break-all font-mono text-xl font-bold tracking-wide text-primary sm:text-2xl">{result?.couple_id || "—"}</p>
            </div>
            <div className="rounded-xl border border-border bg-secondary/40 px-4 py-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-dark/70">Patient 1 UHID</p>
                  <p className="mt-0.5 break-all font-mono text-base font-bold text-primary sm:text-lg">{mainPatient?.patient_id || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-brand-dark/70">Patient 2 UHID</p>
                  <p className="mt-0.5 break-all font-mono text-base font-bold text-primary sm:text-lg">{secondPatient?.patient_id || "—"}</p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-border bg-secondary/70 px-4 py-3.5 sm:mt-6 sm:px-5 sm:py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-dark/70">Registration ID (UHID)</p>
            <p className="mt-1 break-all font-mono text-xl font-bold tracking-wide text-primary sm:text-2xl">{mainPatient?.patient_id || "—"}</p>
          </div>
        )}

        <div className="my-5 text-left sm:my-6">
          {isCoupleResult && <h3 className="mb-2 border-l-4 border-primary pl-2.5 text-sm font-semibold text-foreground">Patient 1 Details</h3>}
          <div className="divide-y divide-rose-100 rounded-xl border border-border bg-white text-sm">
            {summaryRows.map((row) => (
              <div key={row.label} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-3">
                <span className="text-xs text-muted-foreground sm:text-sm">{row.label}</span>
                <span className="break-words font-medium text-foreground sm:text-right">{row.value}</span>
              </div>
            ))}
          </div>
        </div>

        {isCoupleResult && (
          <div className="mb-5 text-left sm:mb-6">
            <h3 className="mb-2 border-l-4 border-primary pl-2.5 text-sm font-semibold text-foreground">Patient 2 Details</h3>
            <div className="divide-y divide-rose-100 rounded-xl border border-border bg-white text-sm">
              {partnerSummaryRows.map((row) => (
                <div key={row.label} className="flex flex-col gap-0.5 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-3">
                  <span className="text-xs text-muted-foreground sm:text-sm">{row.label}</span>
                  <span className="break-words font-medium text-foreground sm:text-right">{row.value}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse justify-center gap-2.5 sm:flex-row sm:gap-3 print:hidden">
          <button type="button" onClick={() => window.print()} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-border bg-white px-5 text-sm font-semibold text-brand-dark transition hover:bg-secondary sm:min-h-11 sm:w-auto">
            <Printer size={16} /> Print / Save
          </button>
          <button onClick={resetToRegistration} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-95 sm:min-h-11 sm:w-auto">
            Register another patient
          </button>
        </div>
      </section>}
    </main>
    <footer className="mt-8 border-t border-border bg-secondary/50 sm:mt-10"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-2 px-3.5 py-4 text-center text-xs text-brand-dark/80 sm:justify-start sm:px-8 sm:py-5 sm:text-left"><AscasBadge size="sm" /><span className="font-semibold text-brand-dark">ASCAS Fertility &amp; Women&apos;s Centre</span><span>· Valasaravakkam · Vadapalani</span></div></footer>
  </div>;
}

export default App;
