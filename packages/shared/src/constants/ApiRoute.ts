export const ApiRoute = {
  AUTHENTICATE: {
    PREFLIGHT: `/auth/preflight`,
    REGISTER: `/auth/register`,
    LOGIN: `/auth/login`,
    VERIFY_EMAIL: `/auth/verify-email`,
    RESEND_VERIFY: `/auth/resend-verify`,
    TOKEN_VERIFICATION: `/auth/verification`,
    LOGOUT: `/auth/logout`,
    CONSENT: `/auth/consent`,
  },
  PROFILE: {
    GET_COUNTRY: `/pfp/user/country`,
    UPDATE_COUNTRY: `/pfp/user/country`,
    UPLOAD_PHOTO: `/pfp/user/photo`,
    GET_PHOTO: `/pfp/user/photo`,
    VALIDATE_PASSWORD: `/auth/password/validate`,
    UPDATE_PASSWORD: `/auth/password/update`,
    UPDATE_USERNAME: `/pfp/user/username`,
  },
  LTA: {
    GET_BUS_SVC_BY_BUSSTOP_CODE: `/lta/bus/services`,
    GET_BUS_ARRIVAL_TIMING: `/lta/timing`,
    GET_NEARBY_BUS_STOPS: `/lta/bus-stops/nearby`,
    GET_NEAREST_MRT_STATIONS: `/lta/mrt-stations/nearest`,
  },
  ADMIN: {
    LIST_USERS: `/auth/admin/users`,
    UPDATE_USER_ROLES: (id: number) => `/auth/admin/users/${id}/roles`,
    REQUEST_LOGS: `/auth/admin/request-logs`,
    REQUEST_LOG_SUMMARY: `/auth/admin/request-logs/summary`,
    /** The emailed code before any owner page: ask for it, then trade it for a token. */
    STEP_UP_REQUEST: `/auth/admin/step-up/request`,
    STEP_UP_VERIFY: `/auth/admin/step-up/verify`,
    /** GET lists, POST adds. */
    DOMAINS: `/domains`,
    DELETE_DOMAIN: (name: string) => `/domains/${encodeURIComponent(name)}/delete`,
  },
  CONTACT: {
    MESSAGE: `/contact/message`,
  },
  ANALYTICS: {
    COLLECT: `/analytics/collect`,
    SYSTEMS: `/analytics/systems`,
    SUMMARY: (key: string, hours: number) =>
      `/analytics/systems/${encodeURIComponent(key)}/summary?hours=${hours}`,
    ADMIN_SYSTEMS: `/analytics/admin/systems`,
  },
  TELEGRAM_LOG_SUBSCRIPTION: {
    ADMIN_LIST: `/auth/admin/telegram-log-subscriptions`,
    ADMIN_TOGGLE: (chatId: number, moduleKey: string) =>
      `/auth/admin/telegram-log-subscriptions/${chatId}/${moduleKey}`,
  },
  HOUSE_LAYOUT: {
    GET_ALL: `/house-layout`,
    CREATE: `/house-layout`,
    GET: (id: string) => `/house-layout/${id}`,
    UPDATE: (id: string) => `/house-layout/${id}/update`,
    DELETE: (id: string) => `/house-layout/${id}/delete`,
  },
  HOUSE_SHARE: {
    GET_ALL: `/house/share`,
    CREATE: `/house/share`,
    REVOKE: (token: string) => `/house/share/${token}/delete`,
    VIEW: (token: string) => `/house/view/${token}`,
  },
  CAMERA: {
    LIST: `/camera/device`,
    CLAIM: `/camera/device/claim`,
    REMOVE: (deviceId: string) => `/camera/device/${deviceId}/delete`,
    /** WebSocket path, joined onto VITE_SERVER_BASE_URL with ws(s):// */
    WS_DASHBOARD: `/camera/ws/dashboard`,
  },
  GUESTBOOK: {
    JOIN: (token: string) => `/guestbook/join/${encodeURIComponent(token)}`,
    ME: `/guestbook/me`,
    AVATAR: `/guestbook/me/avatar`,
    MESSAGES: `/guestbook/me/messages`,
    /** WebSocket paths, joined onto VITE_SERVER_BASE_URL with ws(s):// */
    WS_PHONE: `/guestbook/ws/phone`,
    WS_WALL: `/guestbook/ws/wall`,
    /** The signed-in owner's own guestbooks. */
    ADMIN: {
      EVENTS: `/guestbook/admin/events`,
      EVENT: (id: number) => `/guestbook/admin/events/${id}`,
      DELETE: (id: number) => `/guestbook/admin/events/${id}/delete`,
      ROTATE_JOIN_LINK: (id: number) => `/guestbook/admin/events/${id}/rotate-join-link`,
      ROTATE_WALL_KEY: (id: number) => `/guestbook/admin/events/${id}/rotate-wall-key`,
      CUE: (id: number) => `/guestbook/admin/events/${id}/cue`,
      EXTRAS: (id: number) => `/guestbook/admin/events/${id}/extras`,
      GUESTS: (id: number) => `/guestbook/admin/events/${id}/guests`,
      REMOVE_GUEST: (id: number, guestId: number) =>
        `/guestbook/admin/events/${id}/guests/${guestId}/delete`,
      MESSAGES: (id: number) => `/guestbook/admin/events/${id}/messages`,
      HIDE_MESSAGE: (id: number, messageId: number) =>
        `/guestbook/admin/events/${id}/messages/${messageId}/hide`,
      UNHIDE_MESSAGE: (id: number, messageId: number) =>
        `/guestbook/admin/events/${id}/messages/${messageId}/unhide`,
      DELETE_MESSAGE: (id: number, messageId: number) =>
        `/guestbook/admin/events/${id}/messages/${messageId}/delete`,
      EXPORT: (id: number) => `/guestbook/admin/events/${id}/export`,
      REPLAY: (id: number) => `/guestbook/admin/events/${id}/replay`,
      REPLAY_NOTES: (id: number) => `/guestbook/admin/events/${id}/replay/notes`,
      COUPLE_EMAIL: (id: number) => `/guestbook/admin/events/${id}/couple-email`,
      NOTES_CODE: (id: number) => `/guestbook/admin/events/${id}/notes/code`,
      NOTES_UNLOCK: (id: number) => `/guestbook/admin/events/${id}/notes/unlock`,
    },
  },
  APPLEPAY: {
    GET_ALL: `/applepay`,
    CREATE: `/applepay`,
    DELETE: (transactionId: string) => `/applepay/${transactionId}/delete`,
    RESTORE: (transactionId: string) => `/applepay/${transactionId}/restore`,
    UPDATE_CATEGORY: (transactionId: string) => `/applepay/${transactionId}/category`,
    SET_CARD_LABEL: (cardLast4: string) => `/applepay/card-label/${cardLast4}`,
  },
  TG_IMG: {
    ADMIN: {
      LIST: `/img/admin/list`,
      ADD: `/img/admin/add`,
      REMOVE: `/img/admin/remove`,
    },
  },
  SS_KEY: {
    API_KEY: `/ss-key/api-key`,
    RENAME_API_KEY: `/ss-key/api-key/name`,
    REVOKE_API_KEY: `/ss-key/api-key/delete`,
  },
  DATA_GOV_SG: {
    // HDB Resale Flat Prices (Jan 2017 onwards) — update resource ID here if dataset changes
    HDB_RESALE_PRICES: `https://data.gov.sg/api/action/datastore_search`,
    HDB_RESALE_RESOURCE_ID: `d_8b84c4ee58e3cfc0ece0d773c8ca6abc`,
  },
}
