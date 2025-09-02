import React from 'react';

const BotCloneRules = () => {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Bot Clone Rules</h1>
        <p className="text-gray-600">Configure rules for message cloning and forwarding between channels.</p>
      </div>
      
      <div className="mb-6">
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          Add New Rule
        </button>
      </div>
      
      <div className="space-y-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              <h3 className="text-lg font-semibold text-gray-900">Main Channel → Backup Channel</h3>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">Active</span>
              <button className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                </svg>
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Source Channel</label>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-900">@main_channel</p>
                <p className="text-xs text-gray-500">ID: -1001234567890</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Channel</label>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-900">@backup_channel</p>
                <p className="text-xs text-gray-500">ID: -1001234567891</p>
              </div>
            </div>
          </div>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Clone Settings</label>
            <div className="space-y-2">
              <div className="flex items-center space-x-3">
                <input type="checkbox" checked className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Clone text messages</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" checked className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Clone media files</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Clone reactions</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" checked className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Preserve formatting</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>Messages cloned: 1,234</span>
            <span>Last activity: 5 minutes ago</span>
          </div>
          
          <div className="mt-4 flex space-x-2">
            <button className="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors">
              Edit Rule
            </button>
            <button className="px-3 py-2 text-sm bg-yellow-100 text-yellow-700 rounded hover:bg-yellow-200 transition-colors">
              Pause
            </button>
            <button className="px-3 py-2 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors">
              Delete
            </button>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
              <h3 className="text-lg font-semibold text-gray-900">News Channel → Archive Channel</h3>
            </div>
            <div className="flex items-center space-x-2">
              <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">Paused</span>
              <button className="text-gray-400 hover:text-gray-600">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z" />
                </svg>
              </button>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Source Channel</label>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-900">@news_channel</p>
                <p className="text-xs text-gray-500">ID: -1001234567892</p>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Target Channel</label>
              <div className="p-3 bg-gray-50 rounded-lg">
                <p className="text-sm font-medium text-gray-900">@archive_channel</p>
                <p className="text-xs text-gray-500">ID: -1001234567893</p>
              </div>
            </div>
          </div>
          
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">Clone Settings</label>
            <div className="space-y-2">
              <div className="flex items-center space-x-3">
                <input type="checkbox" checked className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Clone text messages</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Clone media files</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Clone reactions</span>
              </div>
              <div className="flex items-center space-x-3">
                <input type="checkbox" checked className="rounded border-gray-300" readOnly />
                <span className="text-sm text-gray-700">Preserve formatting</span>
              </div>
            </div>
          </div>
          
          <div className="flex items-center justify-between text-sm text-gray-500">
            <span>Messages cloned: 567</span>
            <span>Last activity: 2 hours ago</span>
          </div>
          
          <div className="mt-4 flex space-x-2">
            <button className="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors">
              Edit Rule
            </button>
            <button className="px-3 py-2 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors">
              Resume
            </button>
            <button className="px-3 py-2 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors">
              Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BotCloneRules;