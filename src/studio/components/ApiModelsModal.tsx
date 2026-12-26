import { Select, Input, Textarea } from "@/components/ui/Field";

import { useState, useEffect } from "react";
import {
  X,
  Eye,
  EyeSlash,
  CheckCircle,
  Trash,
  Key,
} from "@/theme/AdminGlyphs";
import { AuthMode, ImageModelConfig, ModelFormat } from "../types";

interface ApiModelsModalProps {
  open: boolean;
  onClose: () => void;
  models: ImageModelConfig[];
  activeModelId: string;
  envStatus?: { gemini_key_set: boolean; openai_key_set: boolean };
  onSelectModel: (id: string) => void;
  onSaveModel: (model: ImageModelConfig) => void;
  onDeleteModel: (id: string) => void;
}

export default function ApiModelsModal({
  open,
  onClose,
  models,
  activeModelId,
  envStatus,
  onSelectModel,
  onSaveModel,
  onDeleteModel,
}: ApiModelsModalProps) {
  const [editId, setEditId] = useState<string>("");
  const [name, setName] = useState("");
  const [format, setFormat] = useState<ModelFormat>("gemini_imagen");
  const [endpoint, setEndpoint] = useState("");
  const [modelId, setModelId] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("query_key");
  const [customHeaderName, setCustomHeaderName] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [bodyTemplate, setBodyTemplate] = useState(
    '{"model": "{{model}}", "prompt": "{{prompt}}", "aspect_ratio": "{{aspect_ratio}}"}'
  );
  const [responsePath, setResponsePath] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      resetForm();
    }
  }, [open]);

  if (!open) return null;

  function resetForm() {
    setEditId("");
    setName("");
    setFormat("gemini_imagen");
    setEndpoint("");
    setModelId("");
    setAuthMode("query_key");
    setCustomHeaderName("");
    setApiKey("");
    setBodyTemplate(
      '{"model": "{{model}}", "prompt": "{{prompt}}", "aspect_ratio": "{{aspect_ratio}}"}'
    );
    setResponsePath("");
    setFormError(null);
  }

  function startEdit(m: ImageModelConfig) {
    setEditId(m.id);
    setName(m.name);
    setFormat(m.format);
    setEndpoint(m.endpoint);
    setModelId(m.modelId);
    setAuthMode(m.authMode);
    setCustomHeaderName(m.customHeaderName || "");
    setApiKey(m.apiKey || "");
    setBodyTemplate(
      m.bodyTemplate ||
        '{"model": "{{model}}", "prompt": "{{prompt}}", "aspect_ratio": "{{aspect_ratio}}"}'
    );
    setResponsePath(m.responsePath || "");
    setFormError(null);
  }

  function isModelReady(m: ImageModelConfig): boolean {
    if (m.authMode === "none") return true;
    if (m.apiKey && m.apiKey.trim().length > 0) return true;
    if (
      (m.format === "google_sdk" ||
        m.format === "gemini_imagen" ||
        m.format === "gemini_native") &&
      envStatus?.gemini_key_set
    ) {
      return true;
    }
    if (m.format === "openai_images" && envStatus?.openai_key_set) {
      return true;
    }
    return false;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedEndpoint = endpoint.trim();
    if (format !== "google_sdk" && !trimmedEndpoint.startsWith("https://")) {
      setFormError("Endpoint URL must start with https://");
      return;
    }

    const existing = editId ? models.find((m) => m.id === editId) : undefined;
    const payload: ImageModelConfig = {
      id: existing ? existing.id : `custom_${Date.now()}`,
      name: name.trim(),
      format,
      endpoint: trimmedEndpoint,
      modelId: modelId.trim(),
      authMode,
      customHeaderName: customHeaderName.trim(),
      apiKey: apiKey.trim(),
      bodyTemplate: bodyTemplate.trim(),
      responsePath: responsePath.trim(),
      builtin: existing ? existing.builtin : false,
    };

    onSaveModel(payload);
    resetForm();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-gray-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl border border-border-default w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white px-6 py-4 border-b border-border-default flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-icon-well text-brand-navy flex items-center justify-center">
              <Key className="w-4 h-4" weight="duotone" />
            </div>
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Image Generation APIs &amp; Custom Models
              </h2>
              <p className="text-xs text-[#475569]">
                Requests are brokered server-side through FastAPI. Configure keys here or in{" "}
                <code className="font-mono text-[11px]">backend/.env</code>.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-border-default text-[#475569] hover:text-text-primary"
            aria-label="Close API settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Configured Models List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#475569]">
                Configured Models
              </h3>
              <div className="flex items-center gap-2 text-[11px] font-mono text-[#475569]">
                {envStatus?.gemini_key_set && (
                  <span className="px-2 py-0.5 rounded bg-icon-well text-brand-navy">
                    .env GEMINI_API_KEY active
                  </span>
                )}
                {envStatus?.openai_key_set && (
                  <span className="px-2 py-0.5 rounded bg-icon-well text-brand-navy">
                    .env OPENAI_API_KEY active
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {models.map((m) => {
                const isActive = m.id === activeModelId;
                const ready = isModelReady(m);
                return (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                      isActive
                        ? "border-primary bg-icon-well"
                        : "border-border-default bg-white"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-bold text-text-primary">
                          {m.name}
                        </span>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-border-default text-[#475569]">
                          {m.modelId}
                        </span>
                        <span
                          className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                            ready
                              ? "bg-icon-well text-brand-navy"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {ready
                            ? m.authMode === "none"
                              ? "No Auth"
                              : "Ready"
                            : "Key Needed"}
                        </span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded bg-primary text-white">
                            <CheckCircle className="w-3 h-3" weight="fill" /> Active
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-[#475569] truncate mt-1">
                        {m.endpoint || "Google GenAI SDK (native client)"}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={() => onSelectModel(m.id)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary-pressed"
                        >
                          Use
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border border-border-default bg-white text-text-primary hover:bg-[#F8FAFC]"
                      >
                        Edit
                      </button>
                      {!m.builtin && (
                        <button
                          type="button"
                          onClick={() => onDeleteModel(m.id)}
                          className="p-1.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C] hover:bg-red-100"
                          title="Delete custom model"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add / Edit Form */}
          <form
            onSubmit={handleSubmit}
            className="p-5 rounded-xl bg-[#F8FAFC] border border-border-default space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-brand-navy">
                {editId ? `Edit Model: ${name}` : "Add Custom Image Generation Model"}
              </h3>
              {editId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="text-xs font-semibold text-[#475569] hover:text-text-primary"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {formError && (
              <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  Display Name *
                </label>
                <Input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Flux Pro / ForkThis Cloud"
                  className="w-full h-9 px-3 rounded-lg bg-white border border-border-default text-xs focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  API Payload Format *
                </label>
                <Select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as ModelFormat)}
                  className="w-full h-9 px-3 rounded-lg bg-white border border-border-default text-xs font-medium focus:outline-none focus:border-primary"
                >
                  <option value="google_sdk">Google GenAI SDK (Nano Banana 3)</option>
                  <option value="gemini_imagen">Google Imagen (:predict)</option>
                  <option value="gemini_native">
                    Google Gemini Native Image (:generateContent)
                  </option>
                  <option value="openai_images">
                    OpenAI-Compatible (/v1/images/generations)
                  </option>
                  <option value="custom_json">Custom JSON Template</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  HTTPS Endpoint URL {format === "google_sdk" ? "(Optional)" : "*"}
                </label>
                <Input
                  required={format !== "google_sdk"}
                  type="text"
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  placeholder="https://api.example.com/v1/images/generations"
                  className="w-full h-9 px-3 rounded-lg bg-white border border-border-default text-xs font-mono focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  Model ID *
                </label>
                <Input
                  required
                  type="text"
                  value={modelId}
                  onChange={(e) => setModelId(e.target.value)}
                  placeholder="e.g., gemini-nano-banana-3 or gpt-image-1"
                  className="w-full h-9 px-3 rounded-lg bg-white border border-border-default text-xs font-mono focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-text-primary mb-1">
                  Authentication
                </label>
                <Select
                  value={authMode}
                  onChange={(e) => setAuthMode(e.target.value as AuthMode)}
                  className="w-full h-9 px-2.5 rounded-lg bg-white border border-border-default text-xs font-medium focus:outline-none focus:border-primary"
                >
                  <option value="query_key">Query Param: ?key=...</option>
                  <option value="bearer">Header: Authorization Bearer</option>
                  <option value="x_api_key">Header: x-api-key</option>
                  <option value="custom_header">Custom Header</option>
                  <option value="none">No Auth</option>
                </Select>
              </div>

              {authMode === "custom_header" && (
                <div>
                  <label className="block text-xs font-semibold text-text-primary mb-1">
                    Header Name
                  </label>
                  <Input
                    type="text"
                    value={customHeaderName}
                    onChange={(e) => setCustomHeaderName(e.target.value)}
                    placeholder="X-Custom-Key"
                    className="w-full h-9 px-3 rounded-lg bg-white border border-border-default text-xs font-mono focus:outline-none focus:border-primary"
                  />
                </div>
              )}

              {authMode !== "none" && (
                <div
                  className={
                    authMode === "custom_header" ? "sm:col-span-1" : "sm:col-span-2"
                  }
                >
                  <label className="block text-xs font-semibold text-text-primary mb-1">
                    API Key (optional if set in backend/.env)
                  </label>
                  <div className="relative">
                    <Input
                      type={showKey ? "text" : "password"}
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="Paste API key..."
                      className="w-full h-9 pl-3 pr-9 rounded-lg bg-white border border-border-default text-xs font-mono focus:outline-none focus:border-primary"
                    />
                    <button
                      type="button"
                      onClick={() => setShowKey((s) => !s)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-tertiary hover:text-text-primary"
                      aria-label="Toggle API key visibility"
                    >
                      {showKey ? (
                        <EyeSlash className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {format === "custom_json" && (
              <div className="space-y-3 pt-2 border-t border-border-default">
                <div>
                  <label className="block text-xs font-semibold text-text-primary mb-1">
                    Custom JSON Request Body (supports{" "}
                    <code className="font-mono">{"{{prompt}}"}</code>,{" "}
                    <code className="font-mono">{"{{model}}"}</code>,{" "}
                    <code className="font-mono">{"{{aspect_ratio}}"}</code>)
                  </label>
                  <Textarea
                    rows={3}
                    value={bodyTemplate}
                    onChange={(e) => setBodyTemplate(e.target.value)}
                    className="w-full p-2.5 rounded-lg bg-white border border-border-default text-[11px] font-mono focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-text-primary mb-1">
                    Optional Response Image Path (dot-path, e.g.{" "}
                    <code className="font-mono">data.0.b64_json</code>)
                  </label>
                  <Input
                    type="text"
                    value={responsePath}
                    onChange={(e) => setResponsePath(e.target.value)}
                    placeholder="Leave blank for automatic detection"
                    className="w-full h-9 px-3 rounded-lg bg-white border border-border-default text-xs font-mono focus:outline-none focus:border-primary"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end pt-2">
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary-pressed transition"
              >
                Save Model &amp; Set Active
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
