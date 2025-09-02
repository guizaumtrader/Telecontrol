import React from 'react';

const BotCampaigns = () => {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Bot Campaigns</h1>
        <p className="text-gray-600">Create and manage your bot marketing campaigns.</p>
      </div>
      
      <div className="mb-6">
        <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
          Create New Campaign
        </button>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Welcome Campaign</h3>
            <span className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded-full">Active</span>
          </div>
          <p className="text-gray-600 text-sm mb-4">Automated welcome messages for new users</p>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Messages sent:</span>
              <span className="font-medium">1,234</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Success rate:</span>
              <span className="font-medium">98.5%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Created:</span>
              <span className="font-medium">2 days ago</span>
            </div>
          </div>
          <div className="mt-4 flex space-x-2">
            <button className="flex-1 px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors">
              Edit
            </button>
            <button className="flex-1 px-3 py-2 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors">
              Stop
            </button>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Product Promotion</h3>
            <span className="px-2 py-1 bg-yellow-100 text-yellow-800 text-xs rounded-full">Paused</span>
          </div>
          <p className="text-gray-600 text-sm mb-4">Promote featured products to subscribers</p>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Messages sent:</span>
              <span className="font-medium">567</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Success rate:</span>
              <span className="font-medium">95.2%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Created:</span>
              <span className="font-medium">1 week ago</span>
            </div>
          </div>
          <div className="mt-4 flex space-x-2">
            <button className="flex-1 px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors">
              Edit
            </button>
            <button className="flex-1 px-3 py-2 text-sm bg-green-100 text-green-700 rounded hover:bg-green-200 transition-colors">
              Resume
            </button>
          </div>
        </div>
        
        <div className="bg-white p-6 rounded-lg shadow-sm border">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold text-gray-900">Newsletter</h3>
            <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">Scheduled</span>
          </div>
          <p className="text-gray-600 text-sm mb-4">Weekly newsletter with updates and tips</p>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Next send:</span>
              <span className="font-medium">Tomorrow 9:00 AM</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Subscribers:</span>
              <span className="font-medium">2,456</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Created:</span>
              <span className="font-medium">3 weeks ago</span>
            </div>
          </div>
          <div className="mt-4 flex space-x-2">
            <button className="flex-1 px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200 transition-colors">
              Edit
            </button>
            <button className="flex-1 px-3 py-2 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200 transition-colors">
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BotCampaigns;