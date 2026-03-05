import { registerModule } from '../registry';
import { donorCapabilities } from './donors';
import { campaignCapabilities } from './campaigns';
import { donationCapabilities } from './donations';
import { eventCapabilities } from './events';
import { communicationCapabilities } from './communications';
import { segmentCapabilities } from './segments';

registerModule(donorCapabilities);
registerModule(campaignCapabilities);
registerModule(donationCapabilities);
registerModule(eventCapabilities);
registerModule(communicationCapabilities);
registerModule(segmentCapabilities);

export {
  donorCapabilities,
  campaignCapabilities,
  donationCapabilities,
  eventCapabilities,
  communicationCapabilities,
  segmentCapabilities,
};
