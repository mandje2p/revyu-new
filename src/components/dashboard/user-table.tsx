import React from "react";
import { ArrowRight } from "lucide-react";

interface User {
  id: number;
  email: string;
  segment: string;
  status: string;
  billing: string;
}

interface UserTableProps {
  users: User[];
}

export const UserTable: React.FC<UserTableProps> = ({ users }) => {
  return (
    <div className="bg-white rounded-xl md:rounded-2xl border border-gray-200 overflow-hidden">
      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 bg-[#F9F7F4]">
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Compte
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Segment
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Statut
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Billing
              </th>
              <th className="px-6 py-4 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {users.map((user) => (
              <tr key={user.id} className="hover:bg-[#F9F7F4] transition-colors">
                <td className="px-6 py-4">
                  <div>
                    <p className="font-medium text-gray-900 text-sm">{user.email}</p>
                    <p className="text-xs text-gray-500">{user.email}</p>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-[#E8D4B8] text-gray-800">
                    {user.segment}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    {user.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-gray-600">
                  {user.billing}
                </td>
                <td className="px-6 py-4">
                  <button className="inline-flex items-center gap-2 text-[#8B4545] hover:text-[#5C2E2E] font-medium text-sm transition-colors">
                    Se connecter
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards View */}
      <div className="md:hidden divide-y divide-gray-200">
        {users.map((user) => (
          <div key={user.id} className="p-4 space-y-3 hover:bg-[#F9F7F4] transition-colors">
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Compte</p>
              <p className="font-medium text-gray-900">{user.email}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Segment</p>
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-[#E8D4B8] text-gray-800">
                  {user.segment}
                </span>
              </div>
              <div>
                <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Statut</p>
                <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  {user.status}
                </span>
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Billing</p>
              <p className="text-sm text-gray-600">{user.billing}</p>
            </div>
            <button className="w-full flex items-center justify-center gap-2 px-4 py-2 text-[#8B4545] hover:text-[#5C2E2E] font-medium text-sm transition-colors bg-[#F9F7F4] rounded-lg hover:bg-[#E8DED0]">
              Se connecter
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
