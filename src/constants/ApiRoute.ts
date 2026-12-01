export const ApiRoute = {
  AUTHENTICATE: {
    PREFLIGHT: `/auth/preflight`,
    REGISTER: `/auth/register`,
    LOGIN: `/auth/login`,
    VERIFY_EMAIL: `/auth/verify-email`,
    RESEND_VERIFY: `/auth/resend-verify`,
    TOKEN_VERIFICATION: `/auth/verification`,
    LOGOUT: `/auth/logout`,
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
  ITINERARY: {
    GET_ALL: `/itinerary`,
    RETRIEVE_BY_ID: (sessionId: string | undefined) => `/itinerary/${sessionId}`,
    RETRIEVE_BY_SHORT_CODE: (shortCode: string) => `/itinerary/v/${shortCode}`,
    CREATE: `/itinerary`,
    MODIFY: (sessionId: string) => `/itinerary/${sessionId}/update`,
    CHECK_PERMISSION: `/itinerary/challenge`,
    DELETE: (sessionId: string) => `/itinerary/${sessionId}/delete`,
  },
  ADMIN: {
    LIST_USERS: `/auth/admin/users`,
    UPDATE_USER_ROLES: (id: number) => `/auth/admin/users/${id}/roles`,
    SEARCH_REQUEST_LOG: (requestId: string) => `/auth/admin/request-logs/${requestId}`,
    RECENT_REQUEST_LOGS: (limit: number) => `/auth/admin/recent-request-logs?limit=${limit}`,
    /** Filtered list over the kept days; build the query with `requestLogListQuery()` (utilities/RequestLogQuery). */
    LIST_REQUEST_LOGS: (query: string) => `/auth/admin/request-logs${query ? `?${query}` : ''}`,
    REQUEST_LOG_SUMMARY: `/auth/admin/request-logs/summary`,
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
    ADMIN_ACCESS: (key: string) => `/analytics/admin/systems/${encodeURIComponent(key)}/access`,
    ADMIN_REVOKE: (key: string, userId: number) =>
      `/analytics/admin/systems/${encodeURIComponent(key)}/access/${userId}/revoke`,
  },
  TELEGRAM_LOG_SUBSCRIPTION: {
    ADMIN_LIST: `/auth/admin/telegram-log-subscriptions`,
    ADMIN_TOGGLE: (chatId: number, moduleKey: string) =>
      `/auth/admin/telegram-log-subscriptions/${chatId}/${moduleKey}`,
  },
  BUDGET: {
    GET_ALL: `/budget`,
    CREATE: `/budget`,
    RETRIEVE_BY_ID: (sessionId: string) => `/budget/${sessionId}`,
    RENAME: (sessionId: string) => `/budget/${sessionId}/update`,
    DELETE: (sessionId: string) => `/budget/${sessionId}/delete`,
    CREATE_ITEM: (sessionId: string) => `/budget/${sessionId}/item`,
    UPDATE_ITEM: (sessionId: string, itemId: string) => `/budget/${sessionId}/item/${itemId}/update`,
    DELETE_ITEM: (sessionId: string, itemId: string) => `/budget/${sessionId}/item/${itemId}/delete`,
    RESTORE_ITEM: (sessionId: string, itemId: string) => `/budget/${sessionId}/item/${itemId}/restore`,
    ADD_COLLABORATOR: (sessionId: string) => `/budget/${sessionId}/collaborator`,
    REMOVE_COLLABORATOR: (sessionId: string, userId: number) => `/budget/${sessionId}/collaborator/${userId}/delete`,
    LEAVE: (sessionId: string) => `/budget/${sessionId}/leave`,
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
  TODO: {
    GET_ALL: `/todo`,
    CREATE: `/todo`,
    REORDER: `/todo/reorder`,
    UPDATE: (taskId: string) => `/todo/${taskId}/update`,
    DELETE: (taskId: string) => `/todo/${taskId}/delete`,
    RESTORE: (taskId: string) => `/todo/${taskId}/restore`,
  },
  APPLEPAY: {
    GET_ALL: `/applepay`,
    CREATE: `/applepay`,
    DELETE: (transactionId: string) => `/applepay/${transactionId}/delete`,
    RESTORE: (transactionId: string) => `/applepay/${transactionId}/restore`,
    UPDATE_CATEGORY: (transactionId: string) => `/applepay/${transactionId}/category`,
    SET_CARD_LABEL: (cardLast4: string) => `/applepay/card-label/${cardLast4}`,
  },
  FILE: {
    DELETE: `/file/delete`,
  },
  TG_IMG: {
    UPLOAD: `/img/upload`,
    GET: (shortCode: string) => `/img/${shortCode}`,
    ADMIN: {
      LIST: `/img/admin/list`,
      ADD: `/img/admin/add`,
      REMOVE: `/img/admin/remove`,
    },
  },
  SUGGESTION: {
    PACKING:    `/suggestion/packing`,
    NOTES:      (country: string) => `/suggestion/note?country=${encodeURIComponent(country)}`,
    CREATE_PACKING:  `/suggestion/packing`,
    DELETE_PACKING:  (id: number) => `/suggestion/packing/${id}/delete`,
    CREATE_NOTE:     `/suggestion/note`,
    DELETE_NOTE:     (id: number) => `/suggestion/note/${id}/delete`,
  },
  SS_KEY: {
    API_KEY:  `/ss-key/api-key`,
    RENAME_API_KEY: `/ss-key/api-key/name`,
    REVOKE_API_KEY: `/ss-key/api-key/delete`,
  },
  DATA_GOV_SG: {
    // HDB Resale Flat Prices (Jan 2017 onwards) — update resource ID here if dataset changes
    HDB_RESALE_PRICES: `https://data.gov.sg/api/action/datastore_search`,
    HDB_RESALE_RESOURCE_ID: `d_8b84c4ee58e3cfc0ece0d773c8ca6abc`,
  },
}
