import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView } from "react-native-webview";

type StickerItem = { id: string; emoji: string };
type JournalPhoto = { uri: string; width: number; height: number };

type JournalPage = {
  id: string;
  text: string;
  textHtml?: string;
  photos: JournalPhoto[] | string[];
  stickers: StickerItem[];
};

type JournalEntry = {
  date: string;
  pages: JournalPage[];
  paper: string;
};

const STORAGE_KEY = "nexa_journal_v2";

const PAPER_STYLES = [
  { name: "Antique", background: "#F7F0DD", line: "#D9CDAF", ink: "#554B40" },
  { name: "Rose", background: "#FFF0F3", line: "#E7C5CF", ink: "#654A52" },
  { name: "Lavender", background: "#F5F0FC", line: "#D9CBE9", ink: "#554D63" },
  { name: "Sage", background: "#EFF5EA", line: "#CBDCC4", ink: "#4F5A49" },
  { name: "Sky", background: "#EDF5FA", line: "#C7DAE7", ink: "#4A5961" },
  {
    name: "Warm White",
    background: "#FFFDF7",
    line: "#E5DED0",
    ink: "#504A43",
  },
];

const FONT_STYLES = [
  {
    name: "Soft Ink",
    family: "cursive",
    weight: "400",
    style: "normal",
    sample: "soft little thoughts",
  },
  {
    name: "Casual",
    family: "Comic Sans MS, cursive",
    weight: "400",
    style: "normal",
    sample: "casual everyday note",
  },
  {
    name: "Diary",
    family: "Segoe Print, Bradley Hand, cursive",
    weight: "500",
    style: "normal",
    sample: "my diary handwriting",
  },
  {
    name: "Bold Pen",
    family: "cursive",
    weight: "700",
    style: "normal",
    sample: "important thoughts",
  },
  {
    name: "Slanted Ink",
    family: "cursive",
    weight: "500",
    style: "italic",
    sample: "dreams & reflections",
  },
  {
    name: "Typewriter",
    family: "monospace",
    weight: "400",
    style: "normal",
    sample: "a tiny typed memory",
  },
];

const HIGHLIGHT_COLORS = [
  { name: "Sun", color: "#FFF0A8" },
  { name: "Peach", color: "#FFD8B8" },
  { name: "Rose", color: "#FFD4DE" },
  { name: "Mint", color: "#D6F1D3" },
  { name: "Sky", color: "#D5ECFF" },
  { name: "Lavender", color: "#E7D9FF" },
  { name: "None", color: "transparent" },
];

const STICKERS = [
  "🌸",
  "🌷",
  "🌻",
  "🌿",
  "🍀",
  "🦋",
  "✨",
  "⭐",
  "🌙",
  "☀️",
  "☁️",
  "💫",
  "💖",
  "🤍",
  "💕",
  "🎀",
  "🧸",
  "🍓",
  "🍰",
  "☕",
  "📚",
  "🎧",
  "🎨",
  "✈️",
  "🌎",
  "🏆",
  "💡",
  "📝",
];

const PROMPTS = [
  "What made me smile today?",
  "What am I grateful for today?",
  "What beautiful moment do I want to remember?",
  "What did I learn about myself today?",
  "What am I proud of today?",
  "What made today special?",
  "What did I enjoy most about my life today?",
  "What is something beautiful I noticed today?",
];

function getDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(dateKey: string) {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

function formatShortDate(dateKey: string) {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function createPage(): JournalPage {
  return {
    id: `${Date.now()}-${Math.random()}`,
    text: "",
    textHtml: "",
    photos: [],
    stickers: [],
  };
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;");
}

function plainTextFromHtml(html: string) {
  return html
    .replace(/<br\s*\/?>(\n)?/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

function legacyTextToHtml(text: string) {
  if (!text) return "";
  return escapeHtml(text).replace(/\n/g, "<br>");
}

function normalizePhoto(photo: JournalPhoto | string): Promise<JournalPhoto> {
  if (typeof photo !== "string") return Promise.resolve(photo);
  return new Promise((resolve) => {
    Image.getSize(
      photo,
      (width, height) => resolve({ uri: photo, width, height }),
      () => resolve({ uri: photo, width: 1200, height: 900 }),
    );
  });
}

const EDITOR_HTML = (
  initialHtml: string,
  paper: (typeof PAPER_STYLES)[number],
) => `<!doctype html>
<html><head><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no"><style>
*{box-sizing:border-box}html,body{margin:0;padding:0;background:transparent}body{font-family:cursive;color:${paper.ink};font-size:23px;line-height:1.62;min-height:390px;-webkit-user-select:text;user-select:text}#editor{min-height:390px;outline:none;padding:4px 2px 12px;background-image:repeating-linear-gradient(to bottom,transparent 0,transparent 36px,${paper.line}55 37px,transparent 38px)}#editor:empty:before{content:attr(data-placeholder);color:#B1A38D}mark{border-radius:4px;padding:0 2px}.ink{background:transparent}
</style></head><body><div id="editor" contenteditable="true" spellcheck="true" data-placeholder="Write something worth remembering...">${initialHtml}</div><script>
const editor=document.getElementById('editor');
function send(){window.ReactNativeWebView.postMessage(JSON.stringify({type:'change',html:editor.innerHTML,text:editor.innerText}));}
editor.addEventListener('input',send);
editor.addEventListener('focus',()=>window.ReactNativeWebView.postMessage(JSON.stringify({type:'focus'})));
function cmd(name,value){editor.focus();document.execCommand('styleWithCSS',false,true);document.execCommand(name,false,value);send();}
function setFont(family,weight,style){editor.focus();document.execCommand('styleWithCSS',false,true);document.execCommand('fontName',false,family);document.querySelectorAll('font[face]').forEach(function(node){if(node.getAttribute('face')===family){node.style.fontFamily=family;node.style.fontWeight=weight;node.style.fontStyle=style;node.style.fontSize='23px';node.removeAttribute('face');}});send();}
function highlight(color){editor.focus();document.execCommand('styleWithCSS',false,true);document.execCommand('hiliteColor',false,color);document.execCommand('backColor',false,color);send();}
function selectAll(){editor.focus();document.execCommand('selectAll',false,null);}
window.addEventListener('message',()=>{});
window.setFont=setFont;window.highlight=highlight;window.selectAll=selectAll;
</script></body></html>`;

function pageTextHtml(entry: JournalEntry | null, index: number) {
  const p = entry?.pages[index];
  return p?.textHtml ?? legacyTextToHtml(p?.text ?? "");
}

export default function JournalScreen() {
  const router = useRouter();
  const today = getDateKey();
  const [entries, setEntries] = useState<Record<string, JournalEntry>>({});
  const entriesRef = useRef<Record<string, JournalEntry>>({});
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [showStickers, setShowStickers] = useState(false);
  const [showFonts, setShowFonts] = useState(false);
  const [showHighlights, setShowHighlights] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const webViewRef = useRef<WebView>(null);
  const textSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedEntry = selectedDate ? (entries[selectedDate] ?? null) : null;
  const safeCurrentPage = selectedEntry?.pages.length
    ? Math.min(currentPage, selectedEntry.pages.length - 1)
    : 0;
  const page = selectedEntry?.pages[safeCurrentPage] ?? null;
  const selectedPaper = useMemo(
    () =>
      PAPER_STYLES.find((p) => p.name === selectedEntry?.paper) ??
      PAPER_STYLES[0],
    [selectedEntry],
  );
  const editorInitialHtml = pageTextHtml(selectedEntry, safeCurrentPage);
  const editorSource = useMemo(
    () => ({ html: EDITOR_HTML(editorInitialHtml, selectedPaper) }),
    [
      selectedDate,
      selectedEntry?.pages[safeCurrentPage]?.id,
      selectedPaper.name,
    ],
  );
  const journalDates = Object.keys(entries)
    .filter((date) =>
      entries[date].pages.some(
        (p) =>
          p.text.trim() ||
          (p.textHtml && plainTextFromHtml(p.textHtml).trim()) ||
          p.photos.length ||
          p.stickers.length,
      ),
    )
    .sort((a, b) => b.localeCompare(a));

  useEffect(() => {
    loadJournal();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (selectedDate) {
        closeEntry();
        return true;
      }
      router.back();
      return true;
    });
    return () => sub.remove();
  }, [selectedDate]);

  useEffect(
    () => () => {
      if (textSaveTimer.current) clearTimeout(textSaveTimer.current);
    },
    [],
  );

  async function loadJournal() {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as Record<string, JournalEntry>;
      const migrated: Record<string, JournalEntry> = {};
      for (const [date, rawEntry] of Object.entries(parsed || {})) {
        const pages: JournalPage[] = [];
        for (const rawPage of rawEntry.pages || []) {
          const photos = await Promise.all(
            (rawPage.photos || []).map(normalizePhoto),
          );
          pages.push({
            ...rawPage,
            photos,
            textHtml: rawPage.textHtml ?? legacyTextToHtml(rawPage.text ?? ""),
          });
        }
        migrated[date] = { ...rawEntry, pages };
      }
      entriesRef.current = migrated;
      setEntries(migrated);
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
    } catch (error) {
      console.log("Could not load journal:", error);
    } finally {
      setLoaded(true);
    }
  }

  async function saveEntries(updated: Record<string, JournalEntry>) {
    entriesRef.current = updated;
    setEntries(updated);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch (error) {
      console.log("Could not save journal:", error);
    }
  }

  async function openToday() {
    let entry = entriesRef.current[today];
    if (!entry) {
      entry = { date: today, pages: [createPage()], paper: "Antique" };
      await saveEntries({ ...entriesRef.current, [today]: entry });
    }
    setSelectedDate(today);
    setCurrentPage(0);
    setShowStickers(false);
    setShowFonts(false);
    setShowHighlights(false);
    setEditorReady(false);
  }

  function openEntry(date: string) {
    setSelectedDate(date);
    setCurrentPage(0);
    setShowStickers(false);
    setShowFonts(false);
    setShowHighlights(false);
    setEditorReady(false);
  }
  function closeEntry() {
    setShowStickers(false);
    setShowFonts(false);
    setShowHighlights(false);
    setCurrentPage(0);
    setSelectedDate(null);
  }

  async function updateCurrentPage(changes: Partial<JournalPage>) {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry?.pages.length) return;
    const index = Math.min(safeCurrentPage, entry.pages.length - 1);
    const updatedEntry = {
      ...entry,
      pages: entry.pages.map((p, i) =>
        i === index ? { ...p, ...changes } : p,
      ),
    };
    await saveEntries({ ...entriesRef.current, [selectedDate]: updatedEntry });
  }

  function updateRichText(html: string, text: string) {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry?.pages.length) return;
    const index = Math.min(safeCurrentPage, entry.pages.length - 1);
    const updated = {
      ...entry,
      pages: entry.pages.map((p, i) =>
        i === index ? { ...p, text, textHtml: html } : p,
      ),
    };
    entriesRef.current = { ...entriesRef.current, [selectedDate]: updated };
    setEntries(entriesRef.current);
    if (textSaveTimer.current) clearTimeout(textSaveTimer.current);
    textSaveTimer.current = setTimeout(async () => {
      try {
        await AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify(entriesRef.current),
        );
      } catch (e) {
        console.log("Could not save diary text:", e);
      }
    }, 350);
  }

  async function addPage() {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    const updated = { ...entry, pages: [...entry.pages, createPage()] };
    await saveEntries({ ...entriesRef.current, [selectedDate]: updated });
    setCurrentPage(updated.pages.length - 1);
    setEditorReady(false);
  }

  function removePage() {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    if (entry.pages.length <= 1) {
      Alert.alert(
        "Keep your diary page",
        "Every journal entry needs at least one page.",
      );
      return;
    }
    Alert.alert(
      "Remove this page?",
      "This page and everything on it will be removed.",
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Remove",
          style: "destructive",
          onPress: async () => {
            const i = Math.min(safeCurrentPage, entry.pages.length - 1);
            const pages = entry.pages.filter((_, x) => x !== i);
            await saveEntries({
              ...entriesRef.current,
              [selectedDate]: { ...entry, pages },
            });
            setCurrentPage(Math.min(i, pages.length - 1));
            setEditorReady(false);
          },
        },
      ],
    );
  }

  async function changePaper(name: string) {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    await saveEntries({
      ...entriesRef.current,
      [selectedDate]: { ...entry, paper: name },
    });
  }

  async function addPhoto() {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo permission needed",
        "Please allow NEXA to access your photos.",
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 0.9,
      allowsMultipleSelection: false,
    });
    if (result.canceled || !result.assets?.length) return;
    const asset = result.assets[0];
    const photo: JournalPhoto = {
      uri: asset.uri,
      width: asset.width || 1200,
      height: asset.height || 900,
    };
    const p = entry.pages[safeCurrentPage];
    await updateCurrentPage({
      photos: [...(p.photos as JournalPhoto[]), photo],
    });
  }

  async function removePhoto(index: number) {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    const p = entry.pages[safeCurrentPage];
    await updateCurrentPage({
      photos: (p.photos as JournalPhoto[]).filter((_, i) => i !== index),
    });
  }
  async function addSticker(sticker: string) {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    const p = entry.pages[safeCurrentPage];
    await updateCurrentPage({
      stickers: [
        ...p.stickers,
        { id: `${Date.now()}-${Math.random()}`, emoji: sticker },
      ],
    });
    setShowStickers(false);
  }
  async function removeSticker(id: string) {
    if (!selectedDate) return;
    const entry = entriesRef.current[selectedDate];
    if (!entry) return;
    const p = entry.pages[safeCurrentPage];
    await updateCurrentPage({
      stickers: p.stickers.filter((s) => s.id !== id),
    });
  }

  function runEditor(script: string) {
    webViewRef.current?.injectJavaScript(`(function(){${script}})();true;`);
  }
  function applyFont(font: (typeof FONT_STYLES)[number]) {
    runEditor(
      `window.setFont(${JSON.stringify(font.family)},${JSON.stringify(font.weight)},${JSON.stringify(font.style)});`,
    );
    setShowFonts(false);
  }
  function applyHighlight(color: string) {
    runEditor(`window.highlight(${JSON.stringify(color)});`);
    setShowHighlights(false);
  }

  if (!loaded)
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>Opening your diary...</Text>
      </View>
    );

  if (selectedDate && selectedEntry && page) {
    const photos = page.photos as JournalPhoto[];
    return (
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.editorContainer}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.editorTopBar}>
            <Pressable style={styles.circleButton} onPress={closeEntry}>
              <Text style={styles.backArrow}>‹</Text>
            </Pressable>
            <View style={styles.editorCenter}>
              <Text style={styles.editorLabel}>MY DIARY</Text>
              <Text style={styles.pageCounter}>
                Page {safeCurrentPage + 1} of {selectedEntry.pages.length}
              </Text>
            </View>
            <View style={styles.savedBadge}>
              <Text style={styles.savedText}>✓ Saved</Text>
            </View>
          </View>

          <View
            style={[
              styles.paper,
              { backgroundColor: selectedPaper.background },
            ]}
          >
            <View style={styles.paperFold} />
            <View style={styles.paperEdge} />
            <View style={styles.paperFiberA} />
            <View style={styles.paperFiberB} />
            <View style={styles.paperSpeckA} />
            <View style={styles.paperSpeckB} />
            <View style={styles.paperTape}>
              <Text style={styles.tapeText}>NEXA</Text>
            </View>
            <Text style={[styles.paperDate, { color: selectedPaper.ink }]}>
              {formatDate(selectedDate)}
            </Text>
            <Text style={styles.paperSmallLine}>
              A little page from my life ♡
            </Text>
            <View
              style={[
                styles.paperRule,
                { backgroundColor: selectedPaper.line },
              ]}
            />

            {page.stickers.length > 0 && (
              <View style={styles.stickerArea}>
                {page.stickers.map((s) => (
                  <Pressable key={s.id} onLongPress={() => removeSticker(s.id)}>
                    <Text style={styles.pageSticker}>{s.emoji}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {photos.length > 0 && (
              <View style={styles.photoArea}>
                {photos.map((photo, index) => {
                  const ratio = photo.width / photo.height;
                  return (
                    <View
                      key={`${photo.uri}-${index}`}
                      style={[styles.photoFrame, { aspectRatio: ratio }]}
                    >
                      <Image
                        source={{ uri: photo.uri }}
                        style={styles.photo}
                        resizeMode="contain"
                      />
                      <Pressable
                        style={styles.photoRemove}
                        onPress={() => removePhoto(index)}
                      >
                        <Text style={styles.photoRemoveText}>×</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}

            <View style={styles.editorShell}>
              <WebView
                ref={webViewRef}
                originWhitelist={["*"]}
                javaScriptEnabled
                domStorageEnabled
                scrollEnabled={false}
                bounces={false}
                showsVerticalScrollIndicator={false}
                // backgroundColor="transparent"
                source={editorSource}
                onLoad={() => setEditorReady(true)}
                onMessage={(e) => {
                  try {
                    const msg = JSON.parse(e.nativeEvent.data);
                    if (msg.type === "change")
                      updateRichText(msg.html, msg.text);
                  } catch {}
                }}
                style={styles.webEditor}
              />
            </View>
            {!editorReady && (
              <Text style={styles.editorLoading}>Preparing your page...</Text>
            )}
            <Text style={styles.paperFooter}>
              Write it. Feel it. Remember it.
            </Text>
            <Text style={styles.paperPageNumber}>{safeCurrentPage + 1}</Text>
          </View>

          <View style={styles.toolbar}>
            <Pressable style={styles.toolButton} onPress={addPhoto}>
              <Text style={styles.toolEmoji}>📸</Text>
              <Text style={styles.toolText}>Photo</Text>
            </Pressable>
            <Pressable
              style={[styles.toolButton, showFonts && styles.toolActive]}
              onPress={() => {
                setShowFonts((v) => !v);
                setShowHighlights(false);
                setShowStickers(false);
              }}
            >
              <Text style={styles.toolEmoji}>✍️</Text>
              <Text style={styles.toolText}>Ink</Text>
            </Pressable>
            <Pressable
              style={[styles.toolButton, showHighlights && styles.toolActive]}
              onPress={() => {
                setShowHighlights((v) => !v);
                setShowFonts(false);
                setShowStickers(false);
              }}
            >
              <Text style={styles.toolEmoji}>🖍️</Text>
              <Text style={styles.toolText}>Highlight</Text>
            </Pressable>
            <Pressable
              style={styles.toolButton}
              onPress={() => {
                setShowStickers((v) => !v);
                setShowFonts(false);
                setShowHighlights(false);
              }}
            >
              <Text style={styles.toolEmoji}>✨</Text>
              <Text style={styles.toolText}>Sticker</Text>
            </Pressable>
            <Pressable style={styles.toolButton} onPress={addPage}>
              <Text style={styles.toolEmoji}>📄</Text>
              <Text style={styles.toolText}>Page</Text>
            </Pressable>
          </View>

          {showFonts && (
            <View style={styles.optionPanel}>
              <View style={styles.optionHeader}>
                <View>
                  <Text style={styles.optionTitle}>✍️ Choose your ink</Text>
                  <Text style={styles.optionSubtitle}>
                    Select text first, then choose a style.
                  </Text>
                </View>
                <Pressable onPress={() => setShowFonts(false)}>
                  <Text style={styles.stickerClose}>×</Text>
                </Pressable>
              </View>
              <View style={styles.fontGrid}>
                {FONT_STYLES.map((font) => (
                  <Pressable
                    key={font.name}
                    style={styles.fontChoice}
                    onPress={() => applyFont(font)}
                  >
                    <Text
                      style={[
                        styles.fontSample,
                        {
                          fontFamily: font.family,
                          fontWeight: font.weight as any,
                          fontStyle: font.style as any,
                        },
                      ]}
                    >
                      {font.sample}
                    </Text>
                    <Text style={styles.fontName}>{font.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {showHighlights && (
            <View style={styles.optionPanel}>
              <View style={styles.optionHeader}>
                <View>
                  <Text style={styles.optionTitle}>
                    🖍️ Highlight selected words
                  </Text>
                  <Text style={styles.optionSubtitle}>
                    Select a word or sentence, then tap a color.
                  </Text>
                </View>
                <Pressable onPress={() => setShowHighlights(false)}>
                  <Text style={styles.stickerClose}>×</Text>
                </Pressable>
              </View>
              <View style={styles.highlightRow}>
                {HIGHLIGHT_COLORS.map((item) => (
                  <Pressable
                    key={item.name}
                    style={[
                      styles.highlightChoice,
                      {
                        backgroundColor:
                          item.color === "transparent" ? "#F4F0E8" : item.color,
                      },
                      item.name === "None" && styles.noneHighlight,
                    ]}
                    onPress={() => applyHighlight(item.color)}
                  >
                    <Text style={styles.highlightLabel}>{item.name}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {showStickers && (
            <View style={styles.stickerPicker}>
              <View style={styles.stickerPickerHeader}>
                <Text style={styles.stickerPickerTitle}>
                  Choose a little decoration
                </Text>
                <Pressable onPress={() => setShowStickers(false)}>
                  <Text style={styles.stickerClose}>×</Text>
                </Pressable>
              </View>
              <Text style={styles.optionSubtitle}>
                Long-press a sticker on the page to remove it.
              </Text>
              <View style={styles.stickerGrid}>
                {STICKERS.map((s) => (
                  <Pressable
                    key={s}
                    style={styles.stickerChoice}
                    onPress={() => addSticker(s)}
                  >
                    <Text style={styles.stickerChoiceText}>{s}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          <View style={styles.pageControls}>
            <Pressable
              style={[styles.pageNav, safeCurrentPage === 0 && styles.disabled]}
              disabled={safeCurrentPage === 0}
              onPress={() => {
                setCurrentPage((p) => Math.max(0, p - 1));
                setEditorReady(false);
              }}
            >
              <Text style={styles.pageNavText}>← Previous</Text>
            </Pressable>
            <Pressable style={styles.mainAddPage} onPress={addPage}>
              <Text style={styles.mainAddPageText}>+ Add Page</Text>
            </Pressable>
            <Pressable
              style={[
                styles.pageNav,
                safeCurrentPage === selectedEntry.pages.length - 1 &&
                  styles.disabled,
              ]}
              disabled={safeCurrentPage === selectedEntry.pages.length - 1}
              onPress={() => {
                setCurrentPage((p) =>
                  Math.min(selectedEntry.pages.length - 1, p + 1),
                );
                setEditorReady(false);
              }}
            >
              <Text style={styles.pageNavText}>Next →</Text>
            </Pressable>
          </View>

          <View style={styles.customCard}>
            <Text style={styles.customTitle}>🎨 Make your diary yours</Text>
            <Text style={styles.customSubtitle}>Choose your paper feeling</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.paperChoices}
            >
              {PAPER_STYLES.map((p) => (
                <Pressable
                  key={p.name}
                  onPress={() => changePaper(p.name)}
                  style={[
                    styles.paperChoice,
                    {
                      backgroundColor: p.background,
                      borderColor:
                        selectedEntry.paper === p.name ? "#6C63FF" : p.line,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.miniPaperLines,
                      { borderBottomColor: p.line },
                    ]}
                  />
                  <Text style={styles.paperChoiceName}>{p.name}</Text>
                  {selectedEntry.paper === p.name && (
                    <Text style={styles.paperCheck}>✓</Text>
                  )}
                </Pressable>
              ))}
            </ScrollView>
            <Pressable style={styles.removePageButton} onPress={removePage}>
              <Text style={styles.removePageText}>Remove current page</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>My Journal</Text>
          <Text style={styles.subtitle}>Little pages from my life.</Text>
        </View>
        <Text style={styles.headerIcon}>📖</Text>
      </View>
      <Pressable
        style={({ pressed }) => [styles.todayCard, pressed && styles.pressed]}
        onPress={openToday}
      >
        <View style={styles.todayIcon}>
          <Text style={styles.todayIconText}>✎</Text>
        </View>
        <View style={styles.todayContent}>
          <Text style={styles.todayTitle}>
            {entries[today] ? "Continue today's story" : "Write today's story"}
          </Text>
          <Text style={styles.todayDate}>{formatDate(today)}</Text>
        </View>
        <Text style={styles.todayArrow}>›</Text>
      </Pressable>
      <View style={styles.promptCard}>
        <Text style={styles.promptLabel}>TODAY'S LITTLE INVITATION</Text>
        <Text style={styles.promptText}>
          “{PROMPTS[new Date().getDate() % PROMPTS.length]}”
        </Text>
      </View>
      <View style={styles.stackHeader}>
        <Text style={styles.stackTitle}>My days</Text>
        <Text style={styles.stackCount}>
          {journalDates.length}{" "}
          {journalDates.length === 1 ? "memory" : "memories"}
        </Text>
      </View>
      {journalDates.length === 0 ? (
        <View style={styles.emptyJournal}>
          <Text style={styles.emptyEmoji}>🌷</Text>
          <Text style={styles.emptyTitle}>Your first page is waiting.</Text>
          <Text style={styles.emptyDescription}>
            Write something tiny today. A beautiful moment. Something you're
            grateful for. Something that made you feel alive.
          </Text>
          <Pressable style={styles.emptyButton} onPress={openToday}>
            <Text style={styles.emptyButtonText}>Open today's page</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.stack}>
          {journalDates.map((date, index) => {
            const entry = entries[date];
            const preview = entry.pages
              .map((p) =>
                plainTextFromHtml(p.textHtml ?? legacyTextToHtml(p.text)),
              )
              .join(" ")
              .trim();
            const paper =
              PAPER_STYLES.find((p) => p.name === entry.paper) ||
              PAPER_STYLES[0];
            return (
              <Pressable
                key={date}
                style={({ pressed }) => [
                  styles.stackItem,
                  {
                    backgroundColor: paper.background,
                    transform: [{ rotate: index % 2 === 0 ? "-1deg" : "1deg" }],
                  },
                  pressed && styles.stackPressed,
                ]}
                onPress={() => openEntry(date)}
              >
                <View style={styles.stackDate}>
                  <Text style={styles.stackDay}>
                    {new Date(`${date}T00:00:00`).getDate()}
                  </Text>
                  <Text style={styles.stackMonth}>
                    {new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
                      month: "short",
                    })}
                  </Text>
                </View>
                <View style={styles.stackInfo}>
                  <Text style={styles.stackDateText}>
                    {formatShortDate(date)}
                  </Text>
                  <Text numberOfLines={2} style={styles.stackPreview}>
                    {preview ||
                      "A beautiful blank page waiting for your story..."}
                  </Text>
                  <View style={styles.stackMeta}>
                    <Text style={styles.stackPages}>
                      {entry.pages.length}{" "}
                      {entry.pages.length === 1 ? "page" : "pages"}
                    </Text>
                    {entry.pages.some((p) => p.photos.length > 0) && (
                      <Text style={styles.stackPhoto}>📸</Text>
                    )}
                    {entry.pages.some((p) => p.stickers.length > 0) && (
                      <Text style={styles.stackSticker}>✨</Text>
                    )}
                  </View>
                </View>
                <Text style={styles.stackArrow}>›</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={styles.footer}>
        <Text style={styles.footerTitle}>
          Your life is worth remembering. ♡
        </Text>
        <Text style={styles.footerText}>
          This little space is yours — for gratitude, memories, thoughts,
          dreams, lessons and all the beautiful pieces of being you.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#EEE9E1" },
  container: { padding: 22, paddingTop: 56, paddingBottom: 60 },
  editorContainer: { padding: 16, paddingTop: 48, paddingBottom: 60 },
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#EEE9E1",
  },
  loadingText: { fontSize: 17, color: "#716A61" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  title: { fontSize: 35, fontWeight: "800", color: "#292621" },
  subtitle: { fontSize: 16, color: "#7D756C", marginTop: 4 },
  headerIcon: { fontSize: 40 },
  pressed: { opacity: 0.82 },
  todayCard: {
    backgroundColor: "#29252A",
    borderRadius: 25,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 13,
    shadowOffset: { width: 2, height: 7 },
    elevation: 5,
  },
  todayIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#FFFDF7",
    justifyContent: "center",
    alignItems: "center",
  },
  todayIconText: { fontSize: 29, color: "#403941" },
  todayContent: { flex: 1, marginLeft: 15 },
  todayTitle: { color: "#FFF", fontSize: 17, fontWeight: "800" },
  todayDate: { color: "#C8C0C9", fontSize: 13, marginTop: 5 },
  todayArrow: { color: "#FFF", fontSize: 34 },
  promptCard: {
    backgroundColor: "#FFF7E6",
    borderRadius: 23,
    padding: 21,
    marginBottom: 28,
    borderWidth: 1,
    borderColor: "#E9DDC1",
  },
  promptLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
    color: "#9B8866",
  },
  promptText: {
    fontFamily: "cursive",
    fontSize: 22,
    lineHeight: 29,
    color: "#51483D",
    marginTop: 8,
  },
  stackHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  stackTitle: { fontSize: 22, fontWeight: "800", color: "#302D29" },
  stackCount: { fontSize: 13, color: "#8B8379" },
  stack: { gap: 14 },
  stackItem: {
    minHeight: 128,
    borderRadius: 7,
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#DDD4C4",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 9,
    shadowOffset: { width: 2, height: 5 },
    elevation: 3,
  },
  stackPressed: { opacity: 0.85 },
  stackDate: {
    width: 64,
    alignItems: "center",
    borderRightWidth: 1,
    borderRightColor: "#D9D0C0",
    paddingRight: 14,
  },
  stackDay: { fontSize: 34, fontWeight: "800", color: "#514A41" },
  stackMonth: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    color: "#948776",
  },
  stackInfo: { flex: 1, paddingLeft: 16 },
  stackDateText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#91816E",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  stackPreview: {
    fontFamily: "cursive",
    fontSize: 19,
    lineHeight: 24,
    color: "#504A44",
    marginTop: 5,
  },
  stackMeta: { flexDirection: "row", alignItems: "center", marginTop: 7 },
  stackPages: { fontSize: 11, color: "#988E82" },
  stackPhoto: { fontSize: 13, marginLeft: 8 },
  stackSticker: { fontSize: 13, marginLeft: 5 },
  stackArrow: { fontSize: 32, color: "#8C8277", marginLeft: 8 },
  emptyJournal: {
    backgroundColor: "#FFFDF8",
    borderRadius: 27,
    padding: 30,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E5DDCE",
  },
  emptyEmoji: { fontSize: 44 },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#403A34",
    marginTop: 10,
    textAlign: "center",
  },
  emptyDescription: {
    fontSize: 14,
    lineHeight: 21,
    color: "#777067",
    textAlign: "center",
    marginTop: 9,
  },
  emptyButton: {
    backgroundColor: "#302C31",
    borderRadius: 17,
    paddingHorizontal: 21,
    paddingVertical: 13,
    marginTop: 18,
  },
  emptyButtonText: { color: "#FFF", fontSize: 14, fontWeight: "800" },
  editorTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  circleButton: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: "#FFFDF8",
    justifyContent: "center",
    alignItems: "center",
  },
  backArrow: { fontSize: 34, color: "#4C4741", marginTop: -4 },
  editorCenter: { alignItems: "center" },
  editorLabel: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
    color: "#91887D",
  },
  pageCounter: { fontSize: 12, color: "#777067", marginTop: 3 },
  savedBadge: {
    backgroundColor: "#E4F1E1",
    borderRadius: 14,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  savedText: { fontSize: 11, fontWeight: "800", color: "#547150" },
  paper: {
    minHeight: 720,
    width: "100%",
    borderRadius: 5,
    paddingTop: 32,
    paddingHorizontal: 22,
    paddingBottom: 25,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 18,
    shadowOffset: { width: 3, height: 9 },
    elevation: 6,
    borderWidth: 1,
    borderColor: "#DCD2BF",
  },
  paperFold: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 65,
    height: 65,
    backgroundColor: "rgba(120,100,70,.10)",
    borderBottomLeftRadius: 55,
  },
  paperEdge: {
    position: "absolute",
    left: 8,
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: "rgba(100,80,55,.16)",
  },
  paperFiberA: {
    position: "absolute",
    top: 180,
    left: -30,
    width: 180,
    height: 1,
    backgroundColor: "rgba(110,90,60,.09)",
    transform: [{ rotate: "-7deg" }],
  },
  paperFiberB: {
    position: "absolute",
    top: 520,
    right: -40,
    width: 220,
    height: 1,
    backgroundColor: "rgba(110,90,60,.08)",
    transform: [{ rotate: "5deg" }],
  },
  paperSpeckA: {
    position: "absolute",
    top: 270,
    left: 42,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(100,80,55,.12)",
  },
  paperSpeckB: {
    position: "absolute",
    top: 610,
    right: 35,
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(100,80,55,.1)",
  },
  paperTape: {
    position: "absolute",
    top: 15,
    left: "43%",
    width: 58,
    height: 24,
    backgroundColor: "rgba(219,190,142,.38)",
    transform: [{ rotate: "-3deg" }],
    alignItems: "center",
    justifyContent: "center",
  },
  tapeText: {
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1,
    color: "rgba(100,80,55,.55)",
  },
  paperDate: { fontFamily: "cursive", fontWeight: "700", fontSize: 31 },
  paperSmallLine: {
    fontFamily: "cursive",
    fontSize: 17,
    color: "#9A8D79",
    marginTop: 2,
  },
  paperRule: { height: 1, marginTop: 12, marginBottom: 13, opacity: 0.7 },
  stickerArea: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 7,
    minHeight: 35,
  },
  pageSticker: { fontSize: 31, marginRight: 7, marginBottom: 5 },
  photoArea: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 10,
    gap: 9,
  },
  photoFrame: {
    width: "100%",
    maxWidth: "100%",
    backgroundColor: "#FFF",
    padding: 6,
    transform: [{ rotate: "-1deg" }],
    shadowColor: "#000",
    shadowOpacity: 0.13,
    shadowRadius: 5,
    shadowOffset: { width: 1, height: 3 },
    elevation: 3,
  },
  photo: { width: "100%", height: "100%" },
  photoRemove: {
    position: "absolute",
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#302C31",
    alignItems: "center",
    justifyContent: "center",
  },
  photoRemoveText: { color: "#FFF", fontSize: 18, lineHeight: 20 },
  editorShell: { minHeight: 405 },
  webEditor: { height: 405, width: "100%", backgroundColor: "transparent" },
  editorLoading: {
    fontFamily: "cursive",
    fontSize: 15,
    color: "#A29785",
    textAlign: "center",
    marginTop: -405,
    paddingTop: 180,
  },
  paperFooter: {
    fontFamily: "cursive",
    fontSize: 16,
    color: "#A29785",
    textAlign: "center",
    marginTop: 13,
  },
  paperPageNumber: {
    position: "absolute",
    right: 20,
    bottom: 17,
    fontFamily: "cursive",
    fontSize: 16,
    color: "#A29785",
  },
  toolbar: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 9,
    marginTop: 15,
  },
  toolButton: {
    minWidth: 72,
    backgroundColor: "#FFFDF8",
    borderRadius: 17,
    paddingVertical: 11,
    paddingHorizontal: 7,
    alignItems: "center",
  },
  toolActive: { borderWidth: 2, borderColor: "#6C63FF" },
  toolEmoji: { fontSize: 21 },
  toolText: { fontSize: 10, fontWeight: "800", color: "#635C54", marginTop: 3 },
  optionPanel: {
    backgroundColor: "#FFFDF8",
    borderRadius: 22,
    padding: 17,
    marginTop: 13,
    borderWidth: 1,
    borderColor: "#E3DACB",
  },
  optionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  optionTitle: { fontSize: 15, fontWeight: "800", color: "#48423C" },
  optionSubtitle: { fontSize: 12, color: "#958B80", marginTop: 3 },
  fontGrid: { flexDirection: "row", flexWrap: "wrap", gap: 9, marginTop: 14 },
  fontChoice: {
    width: "48%",
    minHeight: 82,
    borderRadius: 15,
    padding: 11,
    backgroundColor: "#F5F0E7",
    borderWidth: 1,
    borderColor: "#E5DCCD",
    justifyContent: "center",
  },
  fontSample: { fontSize: 21, color: "#4D463E" },
  fontName: {
    marginTop: 3,
    fontSize: 10,
    fontWeight: "800",
    color: "#958B80",
    textTransform: "uppercase",
  },
  highlightRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
    marginTop: 15,
  },
  highlightChoice: {
    width: 75,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#DDD4C5",
    alignItems: "center",
    justifyContent: "center",
  },
  noneHighlight: { backgroundColor: "#F4F0E8" },
  highlightLabel: { fontSize: 11, fontWeight: "800", color: "#5E564D" },
  stickerPicker: {
    backgroundColor: "#FFFDF8",
    borderRadius: 22,
    padding: 17,
    marginTop: 13,
    borderWidth: 1,
    borderColor: "#E3DACB",
  },
  stickerPickerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  stickerPickerTitle: { fontSize: 15, fontWeight: "800", color: "#48423C" },
  stickerClose: { fontSize: 25, color: "#8C8378" },
  stickerGrid: { flexDirection: "row", flexWrap: "wrap", marginTop: 12 },
  stickerChoice: {
    width: "14.28%",
    height: 47,
    alignItems: "center",
    justifyContent: "center",
  },
  stickerChoiceText: { fontSize: 26 },
  pageControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 15,
  },
  pageNav: {
    backgroundColor: "#FFFDF8",
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  pageNavText: { fontSize: 12, fontWeight: "700", color: "#625C55" },
  disabled: { opacity: 0.3 },
  mainAddPage: {
    backgroundColor: "#302C31",
    borderRadius: 17,
    paddingHorizontal: 17,
    paddingVertical: 12,
  },
  mainAddPageText: { color: "#FFF", fontSize: 13, fontWeight: "800" },
  customCard: {
    backgroundColor: "#FFFDF8",
    borderRadius: 23,
    padding: 18,
    marginTop: 17,
  },
  customTitle: { fontSize: 17, fontWeight: "800", color: "#37322D" },
  customSubtitle: { fontSize: 13, color: "#8A8178", marginTop: 4 },
  paperChoices: { gap: 10, paddingTop: 14, paddingBottom: 5 },
  paperChoice: {
    width: 95,
    height: 78,
    borderRadius: 10,
    borderWidth: 2,
    padding: 9,
    justifyContent: "space-between",
  },
  miniPaperLines: { height: 29, borderBottomWidth: 1 },
  paperChoiceName: { fontSize: 11, fontWeight: "700", color: "#686057" },
  paperCheck: {
    position: "absolute",
    top: 4,
    right: 6,
    fontSize: 13,
    fontWeight: "900",
    color: "#6C63FF",
  },
  removePageButton: { alignSelf: "center", padding: 8, marginTop: 10 },
  removePageText: { fontSize: 12, fontWeight: "700", color: "#A17B7B" },
  footer: {
    marginTop: 25,
    padding: 21,
    borderRadius: 23,
    backgroundColor: "#E8E0F1",
  },
  footerTitle: { fontSize: 16, fontWeight: "800", color: "#51485D" },
  footerText: { fontSize: 13, lineHeight: 20, color: "#71677C", marginTop: 7 },
});
