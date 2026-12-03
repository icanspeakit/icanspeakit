// Types for the virtual module registered by @icanspeak/core/integration.
declare module 'virtual:icanspeak/course' {
  /** The app's src/course/config.js (see its JSDoc for the keys). */
  const course: import('./course.js').CourseConfig;
  export default course;
}
/** `<app>/src/<path>`: a module the course app keeps (config stubs, app data, not-yet-moved code). */
declare module 'virtual:icanspeak/app/*';
