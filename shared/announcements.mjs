// Canais fixos dos avisos da ArtiSys; a regra fica em electron/announcements-service.cjs.
export const announcementChannels=Object.freeze({
  state:'artisys:announcements:state',read:'artisys:announcements:read',popup:'artisys:announcements:popup',
  dismiss:'artisys:announcements:dismiss',interest:'artisys:announcements:interest',offers:'artisys:announcements:offers'
});
