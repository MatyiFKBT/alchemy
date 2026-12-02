import "./style.css";

const apiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");
const recentKeysStorageKey = "alchemy-object-studio:recent-keys";
const localObjectPrefix = "alchemy-object-studio:object:";

const form = document.querySelector<HTMLFormElement>("#object-form")!;
const keyInput = document.querySelector<HTMLInputElement>("#object-key")!;
const contentInput = document.querySelector<HTMLTextAreaElement>("#object-content")!;
const loadButton = document.querySelector<HTMLButtonElement>("#load-button")!;
const saveStatus = document.querySelector<HTMLElement>("#save-status")!;
const recentList = document.querySelector<HTMLElement>("#recent-list")!;
const emptyState = document.querySelector<HTMLElement>("#empty-state")!;
const objectCount = document.querySelector<HTMLElement>("#object-count")!;
const connectionLabel = document.querySelector<HTMLElement>("#connection-label")!;
const contentCount = document.querySelector<HTMLElement>("#content-count")!;

type RecentObject = {
  key: string;
  savedAt: string;
};

const readRecentObjects = (): RecentObject[] => {
  try {
    return JSON.parse(localStorage.getItem(recentKeysStorageKey) ?? "[]") as RecentObject[];
  } catch {
    return [];
  }
};

const rememberObject = (key: string) => {
  const recent = readRecentObjects().filter((item) => item.key !== key);
  recent.unshift({ key, savedAt: new Date().toISOString() });
  localStorage.setItem(recentKeysStorageKey, JSON.stringify(recent.slice(0, 8)));
  renderRecentObjects();
};

const setStatus = (message: string, state: "idle" | "success" | "error" = "idle") => {
  saveStatus.textContent = message;
  saveStatus.dataset.state = state;
};

const updateContentCount = () => {
  const content = contentInput.value;
  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  contentCount.textContent = `${content.length} characters · ${wordCount} words`;
};

const objectUrl = (key: string) => `${apiUrl}/${encodeURIComponent(key)}`;

const loadObject = async (key: string) => {
  setStatus("Loading object…");

  try {
    if (apiUrl) {
      const response = await fetch(objectUrl(key));
      if (response.status === 404) {
        setStatus(`No object found at “${key}”.`, "error");
        return;
      }
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      contentInput.value = await response.text();
    } else {
      const content = localStorage.getItem(`${localObjectPrefix}${key}`);
      if (content === null) {
        setStatus(`No local object found at “${key}”.`, "error");
        return;
      }
      contentInput.value = content;
    }

    keyInput.value = key;
    rememberObject(key);
    setStatus(`Loaded “${key}”.`, "success");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not load object.", "error");
  }
};

const renderRecentObjects = () => {
  const recent = readRecentObjects();
  recentList.replaceChildren();
  emptyState.hidden = recent.length > 0;
  objectCount.textContent = String(recent.length);

  for (const item of recent) {
    const button = document.createElement("button");
    button.className = "recent-item";
    button.type = "button";

    const icon = document.createElement("span");
    icon.className = "file-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = "TXT";

    const details = document.createElement("span");
    details.className = "recent-item-details";

    const key = document.createElement("strong");
    key.textContent = item.key;

    const savedAt = document.createElement("small");
    savedAt.textContent = `Saved ${new Date(item.savedAt).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    })}`;

    const arrow = document.createElement("span");
    arrow.className = "recent-arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";

    details.append(key, savedAt);
    button.append(icon, details, arrow);
    button.addEventListener("click", () => void loadObject(item.key));
    recentList.append(button);
  }
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const key = keyInput.value.trim();
  const content = contentInput.value;
  if (!key) return;

  setStatus("Saving object…");

  try {
    if (apiUrl) {
      const response = await fetch(objectUrl(key), {
        method: "PUT",
        headers: { "content-type": "text/plain" },
        body: content,
      });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
    } else {
      localStorage.setItem(`${localObjectPrefix}${key}`, content);
    }

    rememberObject(key);
    setStatus(`Saved “${key}”.`, "success");
  } catch (error) {
    setStatus(error instanceof Error ? error.message : "Could not save object.", "error");
  }
});

loadButton.addEventListener("click", () => void loadObject(keyInput.value.trim()));
contentInput.addEventListener("input", updateContentCount);
connectionLabel.textContent = apiUrl ? "Connected to R2" : "Local browser preview";
updateContentCount();
renderRecentObjects();
