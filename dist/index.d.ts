/** Rol del mensaje en la conversación */
type ChatRole = "user" | "assistant" | "system";
/** Opción de menú (pregunta armada) devuelta por el endpoint */
interface AssistantChoiceOption {
    id?: string;
    value?: string;
    label: string;
}
interface AssistantImageItem {
    url: string;
    alt?: string;
}
/**
 * `url`: enlace de página o embed de **YouTube** / **Vimeo** (el widget usa iframe),
 * o **cualquier otra URL** que apunte a un recurso reproducible con `<video>` nativo
 * (p. ej. `.mp4`, `.webm` en tu CDN). `poster` solo aplica al reproductor nativo.
 */
interface AssistantVideoItem {
    url: string;
    poster?: string;
}
/**
 * `menu`: flujo con opciones / nodos. `ai`: conversación libre con tu servidor (modelo IA).
 */
type AssistantResponseMode = "menu" | "ai";
interface AssistantStructuredPayload {
    text: string;
    options?: AssistantChoiceOption[];
    timestamp?: string;
    breadcrumb?: string[];
    images?: AssistantImageItem[];
    videos?: AssistantVideoItem[];
    /** Indica si esta respuesta es menú estructurado o turno de IA (chat libre). */
    responseMode?: AssistantResponseMode;
    /**
     * Solo nodos `action_type: "ai"` (SDK v2): si existe, el widget envía este texto como mensaje
     * de usuario al endpoint de chat justo después de mostrar la tarjeta de bienvenida al nodo.
     */
    promptEnhancement?: string | null;
}
type TransportReply = string | AssistantStructuredPayload;
declare function isAssistantStructuredPayload(v: unknown): v is AssistantStructuredPayload;
declare const META_ASSISTANT_CHOICES: "assistantChoices";
declare const META_ASSISTANT_TIMESTAMP: "assistantTimestamp";
declare const META_ASSISTANT_BREADCRUMB: "assistantBreadcrumb";
declare const META_ASSISTANT_IMAGES: "assistantImages";
declare const META_ASSISTANT_VIDEOS: "assistantVideos";
declare const META_ASSISTANT_RESPONSE_MODE: "assistantResponseMode";
/** Texto a enviar automáticamente al chat (SDK v2 `prompt_enhancement`). */
declare const META_ASSISTANT_PROMPT_ENHANCEMENT: "assistantPromptEnhancement";
/** Clasificación del mensaje del usuario (p. ej. texto libre vs. elección de menú/nodo). */
type UserMessageKind = "user" | "nodo_code";
declare const META_USER_MESSAGE_KIND: "userMessageKind";
/**
 * Si existe, es el valor enviado al transporte/API; `content` del mensaje es lo mostrado en la UI (título).
 */
declare const META_USER_WIRE_PAYLOAD: "userWirePayload";
interface ChatMessage {
    id: string;
    role: ChatRole;
    /** Texto mostrado en la burbuja. En selección de menú suele ser el título; el código va en meta. */
    content: string;
    createdAt: number;
    meta?: Record<string, unknown>;
}
interface StreamChunk {
    delta: string;
    done?: boolean;
}
interface ChatTransport {
    complete(messages: readonly ChatMessage[], options: TransportCallOptions): Promise<TransportReply> | AsyncIterable<StreamChunk>;
}
interface TransportCallOptions {
    signal?: AbortSignal;
    extras?: Record<string, unknown>;
}
interface AgentsChatOptions {
    transport?: ChatTransport;
    systemPrompt?: string;
    sessionId?: string;
    extras?: Record<string, unknown>;
}
interface SendMessageOptions {
    signal?: AbortSignal;
    /**
     * Contenido enviado al API/transporte (p. ej. `id` del nodo). Si se omite, se usa el texto del mensaje.
     * La UI muestra siempre el primer argumento de `sendUserMessage` (título visible).
     */
    wirePayload?: string;
    /** `user`: texto libre · `nodo_code`: elección de menú (código en wire interno). */
    messageKind?: UserMessageKind;
}

type MessageListener = (messages: readonly ChatMessage[]) => void;
type ErrorListener = (err: unknown) => void;
type StatusListener = (status: "idle" | "sending" | "streaming") => void;
declare class AgentsChat {
    private transport;
    private messages;
    private readonly systemPrompt;
    private readonly sessionId;
    private extras;
    private abort;
    private readonly onMessageListeners;
    private readonly onErrorListeners;
    private readonly onStatusListeners;
    constructor(options?: AgentsChatOptions);
    setTransport(t: ChatTransport): void;
    getMessages(): readonly ChatMessage[];
    getSessionId(): string | undefined;
    setExtras(extras: Record<string, unknown> | undefined): void;
    onMessage(fn: MessageListener): () => void;
    onError(fn: ErrorListener): () => void;
    onStatus(fn: StatusListener): () => void;
    clearUserThread(): void;
    abortPending(): void;
    /**
     * Primera respuesta del asistente sin mensaje de usuario en el hilo.
     * El backend recibe solo `messages` existentes (p. ej. solo `system` o `[]`):
     * si devuelve `options`, el widget muestra menú; si no, modo conversación (`responseMode: "ai"` o texto plano).
     */
    requestInitialReply(sendOpts?: SendMessageOptions): Promise<void>;
    sendUserMessage(text: string, sendOpts?: SendMessageOptions): Promise<void>;
    private runTransportCompletion;
    private emitMessages;
    private emitError;
    private setStatus;
}
/** Para el transporte: sustituye `content` por el wire interno cuando existe (menú/nodo). */
declare function messagesForTransport(messages: readonly ChatMessage[]): ChatMessage[];

interface HttpTransportOptions {
    url: string;
    headers?: Record<string, string>;
    body?: (messages: readonly ChatMessage[], options: TransportCallOptions) => unknown;
    parseReply?: (data: unknown) => TransportReply;
}
declare const defaultParseHttpReply: (data: unknown) => TransportReply;
declare function createHttpTransport(opts: HttpTransportOptions): ChatTransport;
declare function createCustomTransport(complete: ChatTransport["complete"]): ChatTransport;
declare function asStream(text: string): AsyncIterable<StreamChunk>;

type BootstrapCacheTransportOptions = {
    /** Primera `complete()` sin mensajes de usuario devuelve esto y no llama al transporte interior. */
    initialReply?: AssistantStructuredPayload;
    /**
     * Por cada `id` de opción de menú (mismo valor que viaja en el wire / content al API),
     * respuesta local. Solo aplica a mensajes de usuario con `meta.userMessageKind === "nodo_code"`.
     */
    menuNodeReplies?: Record<string, AssistantStructuredPayload>;
    /**
     * Si es `true`, un `nodo_code` cuya clave no está en `menuNodeReplies` **no** delega en el
     * transporte interior (rechazo). El interior queda para turnos de usuario en modo IA (`messageKind: "user"`).
     * Útil cuando el árbol de nodos solo existe en la primera carga (HTML o bootstrap), no en `/chat`.
     */
    strictLocalMenuNodes?: boolean;
    /**
     * Tras resolver un clic de menú desde `menuNodeReplies` (p. ej. PUT `/api/sdk/v2/node` con `_id` y `session_id`).
     * Los errores de red no deben romper la UX; captúralos dentro del hook.
     */
    onMenuNodeSelect?: (nodeId: string, signal?: AbortSignal) => void | Promise<void>;
};
/**
 * Envuelve un transporte HTTP (u otro) para:
 * - servir `initialReply` una vez al inicio sin red;
 * - resolver turnos de menú por `menuNodeReplies` sin red cuando la clave coincide;
 * - opcionalmente (`strictLocalMenuNodes`) impedir que selecciones de menú sin mapa vayan al servidor.
 *
 * El resto delega en `inner` (p. ej. POST `/chat` solo para conversación IA).
 */
declare function wrapTransportWithBootstrapCache(inner: ChatTransport, opts: BootstrapCacheTransportOptions): ChatTransport;

type ChatWidgetPlacement = "bottom-left" | "bottom-right" | "top-left" | "top-right" | "inline";
/** Apariencia del panel: claro, oscuro o la preferencia del sistema (`prefers-color-scheme`). */
type ChatWidgetColorScheme = "light" | "dark" | "auto";
type ChatWidgetFaqItem = {
    title: string;
    /** HTML de texto con links (se sanitiza y fuerza target _blank). */
    descriptionHtml: string;
};
/** Tarjeta de catálogo (botiquín en cabecera abre overlay con la lista). */
type ChatWidgetProductItem = {
    /** Título en listado y detalle. Si falta pero hay enlace u otro contenido, el listado usa `linkText` o «Ver producto». */
    title?: string;
    description?: string;
    images?: string[];
    /** Una sola URL de foto; se combina con `images` al normalizar. */
    image?: string;
    price?: string;
    link?: string;
    /** Sinónimo de `link` (p. ej. APIs que envían `url`). */
    url?: string;
    /**
     * Texto del botón que abre `link` en el detalle.
     * Si no hay `title`, el valor por defecto del botón es «Ver producto»; si hay título, «Ver más / comprar».
     */
    linkText?: string;
};
interface ChatWidgetOptions extends AgentsChatOptions {
    title?: string;
    subtitleOnline?: string;
    placement?: ChatWidgetPlacement;
    defaultOpen?: boolean;
    assistantAvatarLetter?: string;
    placeholder?: string;
    className?: string;
    launcherMessage?: string;
    launcherImageUrl?: string;
    launcherImageAlt?: string;
    launcherButtonBackground?: string;
    assistantAvatarImageUrl?: string;
    theme?: ChatWidgetTheme;
    /**
     * Tema visual: `light`, `dark` o `auto` (sigue al sistema).
     * Por defecto `light` (comportamiento anterior).
     */
    colorScheme?: ChatWidgetColorScheme;
    choiceSubmitMode?: ChatWidgetChoiceSubmitMode;
    promptOnFirstOpen?: string;
    menuResetLabel?: string;
    showMenuResetButton?: boolean;
    menuResetMessage?: string;
    /** Texto del botón para enviar otra consulta en hilo de modo IA (visible solo en modo IA). */
    askAgainLabel?: string;
    showAskAgainButton?: boolean;
    /** Mensaje enviado al pulsar; por defecto `__PREGUNTA__` (el backend puede reconocerlo). */
    askAgainMessage?: string;
    /** Mostrar avatar junto a cada mensaje del asistente (por defecto true). */
    showAssistantAvatar?: boolean;
    /** Mostrar icono junto a cada mensaje del usuario (por defecto true). */
    showUserAvatar?: boolean;
    /**
     * En pantallas estrechas (menos de 640px), con el popup abierto, ocupar todo el viewport (por defecto true).
     * Desactiva con false si prefieres el tamaño fijo también en móvil.
     */
    mobileFullscreen?: boolean;
    /**
     * Si es `true` (por defecto), se pide al backend la respuesta inicial **sin** mensaje de usuario
     * (menú `options` o chat según el API). No corre al cargar la página a ciegas:
     * - **Popup** (`placement` ≠ `inline`): solo cuando el panel se abre (FAB / burbuja), salvo `defaultOpen: true`.
     * - **Inline**: en la primera interacción (clic en el panel o foco en el campo de texto).
     * Si defines `promptOnFirstOpen`, se envía ese texto como usuario y no se hace esta petición silenciosa.
     */
    fetchWelcomeOnOpen?: boolean;
    /**
     * Primera pantalla del flujo (menú u otro) servida sin red si el transporte está envuelto
     * (igual que en respuesta remota `KairoRemoteBootstrapResponse.initialReply`).
     * Defínela aquí en integraciones solo-HTML o mezcla con {@link menuNodeReplies}.
     */
    initialReply?: AssistantStructuredPayload;
    /**
     * Respuestas por id de menú precargadas: si el usuario elige una opción con ese wire (`nodo_code`),
     * se usa esta entrada sin llamar al transporte. Origen típico: objeto en el JS de la página o JSON de bootstrap.
     */
    menuNodeReplies?: Record<string, AssistantStructuredPayload>;
    /**
     * Si `true`, un clic de menú cuyo código no está en {@link menuNodeReplies} no hace POST al transporte
     * (error en consola / handler del chat). Así el servidor solo recibe tráfico de modo IA en `/chat`.
     * Por defecto `false` (compatibilidad: el API puede seguir resolviendo nodos en cada turno).
     */
    strictLocalMenuNodes?: boolean;
    /** Preguntas frecuentes (aparece un botón "?" en el header si hay items). */
    faqs?: ChatWidgetFaqItem[];
    /** Catálogo de productos (botón en cabecera si hay al menos un ítem con `title`). */
    products?: ChatWidgetProductItem[];
    /** Título del overlay de FAQ en vista lista (por defecto «Preguntas frecuentes»). */
    faqsPanelTitle?: string;
    /** `aria-label` del botón «?» en la cabecera. Por defecto coincide con `faqsPanelTitle`. */
    faqsButtonAriaLabel?: string;
    /** Título del overlay de catálogo en vista lista (por defecto «Productos»). */
    productsPanelTitle?: string;
    /** `aria-label` del botón de catálogo en la cabecera (por defecto «Catálogo de productos»). */
    productsButtonAriaLabel?: string;
    /**
     * Config de UI para demos/embebidos. Si `config.chatting === false`, el input queda bloqueado
     * hasta que el backend libere el chat (p. ej. `responseMode: "ai"`).
     */
    config?: {
        chatting?: boolean;
        /** Si true, en modo menú se renderiza solo el último nodo (sin historial tipo chat). */
        internalFlowUi?: boolean;
        /**
         * Si es `false`, no se muestra la hora de envío (pie del asistente y burbuja del usuario).
         * Por defecto es `true` (omitir la clave = mostrar hora cuando aplique la lógica actual).
         */
        showTimeChat?: boolean;
        /**
         * Si es `false`, no se muestra el pie «AI / Respuesta» en burbujas del asistente en modo conversación IA.
         * Por defecto es `true`.
         */
        showFooterIAChat?: boolean;
    };
}
type ChatWidgetChoiceSubmitMode = "label" | "id" | "value";
interface ChatWidgetTheme {
    headerBackground?: string;
    headerTitleColor?: string;
    headerSubtitleColor?: string;
    headerBorderColor?: string;
    headerMinButtonHover?: string;
    primary?: string;
    primaryDark?: string;
    launcherRingColor?: string;
    messagesBackground?: string;
    assistantBubbleBackground?: string;
    assistantBubbleBorder?: string;
    assistantBubbleTextColor?: string;
    statusOnlineColor?: string;
    userBubbleBackground?: string;
    /** Color del texto dentro de la burbuja del usuario (p. ej. #111827 o #000000). */
    userBubbleTextColor?: string;
    /** Texto del distintivo en el pie de burbuja cuando la respuesta es de modo IA (por defecto "AI"). */
    assistantAiReplyBadge?: string;
    /** Texto junto al distintivo (por defecto "Respuesta"). */
    assistantAiReplyCaption?: string;
    /** Fondo al pasar el ratón / foco en filas del listado de FAQ (overlay «?»). Por defecto gris neutro. */
    kbListRowHoverBackground?: string;
    /** Color de texto en ese hover (FAQ). */
    kbListRowHoverText?: string;
}
declare function createChatWidget(container: HTMLElement, options?: ChatWidgetOptions): {
    chat: AgentsChat;
    destroy: () => void;
    open: () => void;
    close: () => void;
};

/**
 * Nodo en lista plana tal como viene en `nodes.options` del init (GET|POST `/api/sdk/v2`).
 * @see requerimientos de modificacion.md
 */
type SdkV2Node = {
    _parent_id: string | null;
    _id: string;
    action_type: "navigate" | "static" | "ai";
    title: string;
    description?: string | null;
    predefined_response?: string | null;
    prompt_enhancement?: string | null;
    external_url?: string | null;
    gallery_urls?: string[] | null;
    video_embed_url?: string | null;
    order?: number | null;
};
type SdkV2NodesEnvelope = {
    reply: string | null;
    options: SdkV2Node[];
};
type SdkV2TreeNode = SdkV2Node & {
    children: SdkV2TreeNode[];
};
declare function buildSdkV2Tree(nodes: SdkV2Node[], parentId?: string | null): SdkV2TreeNode[];
/**
 * Convierte la lista plana `nodes.options` + `nodes.reply` en
 * `initialReply` y `menuNodeReplies` para el widget (árbol en cliente; PUT de auditoría aparte).
 */
declare function sdkV2NodesToMenu(envelope: SdkV2NodesEnvelope, flat: SdkV2Node[]): {
    initialReply: AssistantStructuredPayload;
    menuNodeReplies: Record<string, AssistantStructuredPayload>;
};

/** Rutas por defecto respecto a `baseUrl`. */
type KairoApiEndpoints = {
    /** Init: por defecto `"/"`. */
    init?: string;
    /** Menú / nodos: por defecto `"/node"`. */
    node?: string;
    /** IA / conversación: por defecto `"/chat"`. */
    chat?: string;
};
interface KairoApiClientConfig {
    /** Origen del API, sin barra final (p. ej. `https://api.ejemplo.com` o `http://127.0.0.1:8787`). */
    baseUrl: string;
    /** Token enviado como `Authorization: Bearer <apiKey>`. Si está vacío, no se envía la cabecera. */
    apiKey: string;
    endpoints?: KairoApiEndpoints;
    /** Por defecto `POST` (evita caches intermedios en CDN). */
    initMethod?: "GET" | "POST";
    /** Por defecto `localStorage`. */
    sessionPersistence?: "localStorage" | "sessionStorage";
    /** Clave de almacenamiento; por defecto derivada de `baseUrl`. */
    sessionStorageKey?: string;
    headers?: Record<string, string>;
    /** Mezclado en el cuerpo del POST de init. */
    initBody?: Record<string, unknown>;
    fetchInit?: Omit<RequestInit, "body" | "headers" | "method">;
    /**
     * Con árbol SDK v2 (`nodes.options` en init): si es `false`, no se envía PUT de «log» al seleccionar nodo.
     * Por defecto `true` cuando el init trae `nodes.options`.
     */
    nodeSelectionLog?: boolean;
    /**
     * Valores por defecto en cliente; si el init devuelve la misma clave en `widget`, **gana el API**.
     */
    overrides?: Partial<ChatWidgetOptions>;
}
interface KairoInitResponse {
    session_id: string;
    version?: number;
    widget?: Partial<ChatWidgetOptions>;
    products?: ChatWidgetOptions["products"];
    faqs?: ChatWidgetOptions["faqs"];
    initialReply?: unknown;
    menuNodeReplies?: ChatWidgetOptions["menuNodeReplies"];
    strictLocalMenuNodes?: boolean;
    /**
     * Contrato Hub `/api/sdk/v2`: lista plana de nodos; el cliente construye el árbol y el menú local.
     */
    nodes?: SdkV2NodesEnvelope;
}
/** Error HTTP del init (`fetchKairoInit`) o bootstrap; permite tratar 403 (origen no permitido) en la UI. */
declare class KairoHttpError extends Error {
    readonly status: number;
    readonly responseBody: string;
    readonly phase: "init" | "bootstrap" | "token";
    constructor(phase: "init" | "bootstrap" | "token", status: number, responseBody: string);
}
/** Une `baseUrl` normalizada con una ruta que empiece por `/`. */
declare function joinKairoUrl(baseUrl: string, path: string): string;
declare function defaultKairoSessionStorageKey(baseUrl: string): string;
/**
 * Obtiene el JSON de init, valida `session_id` y lo persiste en el almacenamiento configurado.
 */
declare function fetchKairoInit(config: KairoApiClientConfig): Promise<KairoInitResponse>;
interface KairoApiTransportOptions {
    baseUrl: string;
    apiKey: string;
    endpoints?: KairoApiEndpoints;
    /** Primera respuesta sin usuarios (equivalente a cache de bootstrap). */
    initialReply?: AssistantStructuredPayload;
    sessionStorageKey: string;
    sessionPersistence?: "localStorage" | "sessionStorage";
    headers?: Record<string, string>;
    parseReply?: HttpTransportOptions["parseReply"];
}
/**
 * Transporte que enruta `nodo_code` → POST `/node` y el resto → POST `/chat`.
 */
declare function createKairoApiTransport(opts: KairoApiTransportOptions): ChatTransport;
/**
 * Convierte la respuesta de init en opciones para {@link createChatWidget}.
 */
declare function kairoInitResponseToWidgetOptions(init: KairoInitResponse, config: KairoApiClientConfig, overrides?: Partial<ChatWidgetOptions>): ChatWidgetOptions;

/** Respuesta JSON esperada del endpoint de bootstrap (modo remoto). */
interface KairoRemoteBootstrapResponse {
    version?: number;
    /** Campos del widget (tema, título, faqs, products, config, etc.). No uses `transport` aquí: lo fija el SDK. */
    widget?: Partial<ChatWidgetOptions>;
    /** Endpoint de chat: URL absoluta o ruta relativa al origen de `bootstrapUrl` (obligatorio en respuesta real). */
    chat?: {
        url: string;
        headers?: Record<string, string>;
        body?: (messages: readonly ChatMessage[]) => unknown;
    };
    /**
     * Si viene, la primera `complete()` sin mensajes de usuario devuelve esto (menú inicial)
     * sin llamar al endpoint de chat; en modo estricto el árbol de nodos debe venir aquí y en `menuNodeReplies`.
     */
    initialReply?: AssistantStructuredPayload;
    /**
     * Mapa opcional `id` de opción de menú → respuesta. Las selecciones con ese wire se resuelven
     * en el cliente sin POST al endpoint de chat (solo mensajes `nodo_code`).
     */
    menuNodeReplies?: Record<string, AssistantStructuredPayload>;
    /**
     * Igual que {@link ChatWidgetOptions.strictLocalMenuNodes}: nodos solo en esta respuesta (o en `widget`), no en `/chat`.
     */
    strictLocalMenuNodes?: boolean;
}
interface KairoChatRemoteConfig {
    /** URL del bootstrap (p. ej. `https://api.ejemplo.com/v1/widget-config`). */
    bootstrapUrl: string;
    method?: "GET" | "POST";
    headers?: Record<string, string>;
    /** Si se define y no hay `Authorization` en `headers`, se envía `Authorization: Bearer <secretKey>`. */
    secretKey?: string;
    /**
     * Si es `true`, el cuerpo JSON del POST incluye también `secretKey` (compatibilidad con backends antiguos).
     * Por defecto **no** se envía la clave en el cuerpo: solo cabecera `Authorization: Bearer`.
     */
    includeSecretKeyInBody?: boolean;
    /** Mezclado en el cuerpo JSON del POST. Ignorado en GET. */
    bodyExtras?: Record<string, unknown>;
    fetchInit?: Omit<RequestInit, "body" | "headers" | "method">;
    /**
     * Valores por defecto en cliente; si el bootstrap devuelve la misma clave en `widget`, **gana el API**.
     */
    overrides?: Partial<ChatWidgetOptions>;
}
/** Modos: `static` (opciones en JS), `remote` (bootstrap + `chat.url`), `api` (init `/` + `/node` + `/chat`). */
type KairoChatOptions = {
    mode: "static";
    static: ChatWidgetOptions;
} | {
    mode: "remote";
    remote: KairoChatRemoteConfig;
} | {
    mode: "api";
    api: KairoApiClientConfig;
};

/**
 * Muestra el mismo aviso rojo que {@link KairoChat} cuando falla el init/bootstrap (p. ej. captura de `fetchKairoInit`).
 */
declare function showKairoConnectionError(container: HTMLElement, err: unknown): HTMLElement;
/** Resuelve `chat.url` relativa respecto a la URL del bootstrap (o devuelve URL absoluta). */
declare function resolveKairoChatUrl(bootstrapUrl: string, chatPathOrUrl: string): string;
/**
 * Convierte la respuesta JSON del bootstrap en opciones listas para {@link createChatWidget}.
 * `bootstrapUrl` es la URL del POST inicial (sirve para resolver `chat.url` relativas).
 */
declare function kairoBootstrapResponseToWidgetOptions(bootstrapUrl: string, data: KairoRemoteBootstrapResponse, overrides?: Partial<ChatWidgetOptions>): ChatWidgetOptions;
/**
 * Chat embebido: **static**, **remote** (bootstrap + un POST de chat) o **api** (init + `/node` + `/chat`).
 * Por dentro usa {@link createChatWidget}.
 */
declare class KairoChat {
    private readonly container;
    private options;
    private handle;
    private connectionErrorEl;
    constructor(container: HTMLElement, options: KairoChatOptions);
    private clearConnectionError;
    /** Resuelve opciones (fetch en remoto) y monta el widget. Idempotente: si ya estaba montado, destruye y vuelve a montar. */
    mount(): Promise<void>;
    destroy(): void;
    /**
     * Sustituye las opciones de alto nivel; si el widget estaba montado, destruye y vuelve a montar.
     */
    update(next: KairoChatOptions): Promise<void>;
    get chat(): AgentsChat | null;
    open(): void;
    close(): void;
}

interface ChatWidgetTokenOptions {
    /**
     * Clave o token del integrador: se envía solo como cabecera
     * `Authorization: Bearer <token>` (no en el cuerpo JSON).
     */
    token: string;
    /**
     * URL del primer POST de negociación: el servidor responde con la configuración del widget
     * y la URL de chat (contrato {@link KairoRemoteBootstrapResponse}), o el formato antiguo
     * {@link ValidateTokenResponse}.
     */
    apiUrl?: string;
    /**
     * Cuerpo JSON del POST inicial (por defecto `{ "messages": [] }`, alineado al primer turno del chat).
     */
    bootstrapBody?: Record<string, unknown>;
    placement?: ChatWidgetOptions["placement"];
    defaultOpen?: boolean;
    className?: string;
    colorScheme?: ChatWidgetOptions["colorScheme"];
    container?: HTMLElement;
    mobileFullscreen?: boolean;
    themeOverrides?: Partial<ChatWidgetTheme>;
    choiceSubmitMode?: ChatWidgetOptions["choiceSubmitMode"];
    menuResetLabel?: ChatWidgetOptions["menuResetLabel"];
    menuResetMessage?: ChatWidgetOptions["menuResetMessage"];
    showMenuResetButton?: ChatWidgetOptions["showMenuResetButton"];
}
interface ValidateTokenResponse {
    valid: boolean;
    error?: string;
    chatbotId?: string;
    config?: {
        title: string;
        description?: string;
        apiEndpoint: string;
        systemPrompt?: string;
        theme?: ChatWidgetTheme;
        placement: string;
        launcherMessage?: string;
        launcherImageUrl?: string;
        assistantAvatarImageUrl?: string;
        assistantAvatarLetter: string;
    };
}
/**
 * Crea un widget de chat: POST a `apiUrl` con `Authorization: Bearer <token>` y obtiene
 * la configuración y la URL de chat en la respuesta (bootstrap), o validación antigua con `config.apiEndpoint`.
 */
declare function createChatWidgetWithToken(options: ChatWidgetTokenOptions): Promise<{
    chat: AgentsChat;
    destroy: () => void;
    open: () => void;
    close: () => void;
}>;

export { AgentsChat, type AgentsChatOptions, type AssistantChoiceOption, type AssistantImageItem, type AssistantResponseMode, type AssistantStructuredPayload, type AssistantVideoItem, type BootstrapCacheTransportOptions, type ChatMessage, type ChatRole, type ChatTransport, type ChatWidgetChoiceSubmitMode, type ChatWidgetColorScheme, type ChatWidgetFaqItem, type ChatWidgetOptions, type ChatWidgetPlacement, type ChatWidgetProductItem, type ChatWidgetTheme, type ChatWidgetTokenOptions, type ErrorListener, type HttpTransportOptions, type KairoApiClientConfig, type KairoApiEndpoints, type KairoApiTransportOptions, KairoChat, type KairoChatOptions, type KairoChatRemoteConfig, KairoHttpError, type KairoInitResponse, type KairoRemoteBootstrapResponse, META_ASSISTANT_BREADCRUMB, META_ASSISTANT_CHOICES, META_ASSISTANT_IMAGES, META_ASSISTANT_PROMPT_ENHANCEMENT, META_ASSISTANT_RESPONSE_MODE, META_ASSISTANT_TIMESTAMP, META_ASSISTANT_VIDEOS, META_USER_MESSAGE_KIND, META_USER_WIRE_PAYLOAD, type MessageListener, type SdkV2Node, type SdkV2NodesEnvelope, type SdkV2TreeNode, type SendMessageOptions, type StatusListener, type StreamChunk, type TransportCallOptions, type TransportReply, type UserMessageKind, type ValidateTokenResponse, asStream, buildSdkV2Tree, createChatWidget, createChatWidgetWithToken, createCustomTransport, createHttpTransport, createKairoApiTransport, defaultKairoSessionStorageKey, defaultParseHttpReply, fetchKairoInit, isAssistantStructuredPayload, joinKairoUrl, kairoBootstrapResponseToWidgetOptions, kairoInitResponseToWidgetOptions, messagesForTransport, resolveKairoChatUrl, sdkV2NodesToMenu, showKairoConnectionError, wrapTransportWithBootstrapCache };
