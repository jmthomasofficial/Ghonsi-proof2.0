// Google Analytics 4 Helper Functions

export const GA4_EVENTS = {
  // User actions
  SIGN_UP: 'sign_up',
  LOGIN: 'login',
  LOGOUT: 'logout',
  
  // Profile actions
  PROFILE_CREATE: 'profile_create',
  PROFILE_UPDATE: 'profile_update',
  PROFILE_VIEW: 'profile_view',
  
  // Job actions
  JOB_POST: 'job_post',
  JOB_VIEW: 'job_view',
  JOB_APPLY: 'job_apply',
  
  // Search
  SEARCH: 'search',
  
  // Payments
  PAYMENT_INITIATE: 'begin_checkout',
  PAYMENT_SUCCESS: 'purchase',
  
  // Engagement
  BUTTON_CLICK: 'button_click',
  LINK_CLICK: 'link_click',
};

export const trackGA4Event = (eventName, parameters = {}) => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('event', eventName, parameters);
  }
};

export const trackGA4PageView = (url) => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('config', process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID, {
      page_path: url,
    });
  }
};

export const setGA4UserProperties = (properties) => {
  if (typeof window !== 'undefined' && window.gtag) {
    window.gtag('set', 'user_properties', properties);
  }
};
