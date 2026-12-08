import React from 'react';
import { CreatorSettingsProfile } from './types';
import { ConnectedAccounts } from '@/components/social/ConnectedAccounts';

interface SocialMediaTabProps {
  connectedAccounts?: Record<string, boolean>;
  onConnectAccount: (platform: string) => void;
  onDisconnectAccount: (platform: string) => void;
  isDemoUser?: boolean;
  settingsProfile?: CreatorSettingsProfile;
}

export function SocialMediaTab({
  onConnectAccount,
  onDisconnectAccount,
}: SocialMediaTabProps) {
  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <ConnectedAccounts
        onStatusChange={(platformLabel, connected) => {
          if (connected) {
            onConnectAccount(platformLabel);
          } else {
            onDisconnectAccount(platformLabel);
          }
        }}
      />
    </div>
  );
}
