import type {SidebarsConfig} from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
  docsSidebar: [
    {
      type: 'doc',
      id: 'getting-started',
      label: 'Getting Started',
    },
    {
      type: 'category',
      label: 'Architecture',
      collapsed: false,
      items: [
        'architecture/overview',
        'architecture/system-design',
        'architecture/database-schema',
        'architecture/authentication',
      ],
    },
    {
      type: 'category',
      label: 'Guides',
      items: [
        'guides/quick-start',
        'guides/rest-api',
        'guides/forms',
        'guides/testing',
      ],
    },
    {
      type: 'category',
      label: 'Core Concepts',
      items: [
        'concepts/organizations',
        'concepts/contacts',
        'concepts/campaigns',
        'concepts/donations',
        'concepts/events',
      ],
    },
  ],
};

export default sidebars;
