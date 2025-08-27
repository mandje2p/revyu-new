import React from 'react';
import { Edit3, Trash2, Eye, Download, Share2, Settings, Copy, Archive } from 'lucide-react';
import './ActionIcons.css';

interface ActionIconProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  size?: 'sm' | 'md' | 'lg';
}

const ActionIcon: React.FC<ActionIconProps> = ({ 
  icon, 
  label, 
  onClick, 
  variant = 'primary',
  size = 'md' 
}) => {
  return (
    <button
      className={`action-icon action-icon--${variant} action-icon--${size}`}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      <span className="action-icon__content">
        {icon}
      </span>
      <span className="action-icon__tooltip">{label}</span>
    </button>
  );
};

export const ActionIcons: React.FC = () => {
  const handleAction = (action: string) => {
    console.log(`${action} clicked`);
  };

  return (
    <div className="action-icons-demo">
      <h2>Interactive Action Icons</h2>
      
      {/* Primary Actions */}
      <div className="action-icons-group">
        <h3>Primary Actions</h3>
        <div className="action-icons-container">
          <ActionIcon
            icon={<Edit3 size={18} />}
            label="Edit"
            onClick={() => handleAction('Edit')}
            variant="primary"
          />
          <ActionIcon
            icon={<Eye size={18} />}
            label="View"
            onClick={() => handleAction('View')}
            variant="primary"
          />
          <ActionIcon
            icon={<Download size={18} />}
            label="Download"
            onClick={() => handleAction('Download')}
            variant="primary"
          />
          <ActionIcon
            icon={<Share2 size={18} />}
            label="Share"
            onClick={() => handleAction('Share')}
            variant="primary"
          />
        </div>
      </div>

      {/* Secondary Actions */}
      <div className="action-icons-group">
        <h3>Secondary Actions</h3>
        <div className="action-icons-container">
          <ActionIcon
            icon={<Copy size={18} />}
            label="Copy"
            onClick={() => handleAction('Copy')}
            variant="secondary"
          />
          <ActionIcon
            icon={<Archive size={18} />}
            label="Archive"
            onClick={() => handleAction('Archive')}
            variant="secondary"
          />
          <ActionIcon
            icon={<Settings size={18} />}
            label="Settings"
            onClick={() => handleAction('Settings')}
            variant="secondary"
          />
        </div>
      </div>

      {/* Danger Actions */}
      <div className="action-icons-group">
        <h3>Danger Actions</h3>
        <div className="action-icons-container">
          <ActionIcon
            icon={<Trash2 size={18} />}
            label="Delete"
            onClick={() => handleAction('Delete')}
            variant="danger"
          />
        </div>
      </div>

      {/* Different Sizes */}
      <div className="action-icons-group">
        <h3>Different Sizes</h3>
        <div className="action-icons-container">
          <ActionIcon
            icon={<Edit3 size={14} />}
            label="Small Edit"
            onClick={() => handleAction('Small Edit')}
            variant="primary"
            size="sm"
          />
          <ActionIcon
            icon={<Edit3 size={18} />}
            label="Medium Edit"
            onClick={() => handleAction('Medium Edit')}
            variant="primary"
            size="md"
          />
          <ActionIcon
            icon={<Edit3 size={22} />}
            label="Large Edit"
            onClick={() => handleAction('Large Edit')}
            variant="primary"
            size="lg"
          />
        </div>
      </div>
    </div>
  );
};

export default ActionIcons;