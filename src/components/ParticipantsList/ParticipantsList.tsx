import React, { useState } from "react";
import { Card, CardContent } from "../ui/card";
import { Button } from "../ui/button";
import { X, Search, Mail, Phone, User, Calendar, Download } from "lucide-react";

interface ParticipantsListProps {
  isOpen: boolean;
  onClose: () => void;
  gameData?: any;
}

export const ParticipantsList: React.FC<ParticipantsListProps> = ({ 
  isOpen, 
  onClose, 
  gameData 
}) => {
  const [searchTerm, setSearchTerm] = useState("");

  // Mock participants data
  const participants = [
    {
      id: 1,
      firstName: "Marie",
      lastName: "Dubois",
      email: "marie.dubois@email.com",
      phone: "+33 6 12 34 56 78",
      playedAt: "2024-01-15 14:30",
      prize: "10% Discount",
      reviewLeft: true
    },
    {
      id: 2,
      firstName: "Pierre",
      lastName: "Martin",
      email: "pierre.martin@email.com",
      phone: "+33 6 98 76 54 32",
      playedAt: "2024-01-15 16:45",
      prize: "Free Coffee",
      reviewLeft: false
    },
    {
      id: 3,
      firstName: "Sophie",
      lastName: "Bernard",
      email: "sophie.bernard@email.com",
      phone: "+33 6 11 22 33 44",
      playedAt: "2024-01-16 10:15",
      prize: "Free Dessert",
      reviewLeft: true
    },
    {
      id: 4,
      firstName: "Lucas",
      lastName: "Petit",
      email: "lucas.petit@email.com",
      phone: "+33 6 55 66 77 88",
      playedAt: "2024-01-16 18:20",
      prize: "Try Again",
      reviewLeft: false
    },
    {
      id: 5,
      firstName: "Emma",
      lastName: "Roux",
      email: "emma.roux@email.com",
      phone: "+33 6 99 88 77 66",
      playedAt: "2024-01-17 12:00",
      prize: "20% Discount",
      reviewLeft: true
    }
  ];

  const filteredParticipants = participants.filter(participant =>
    `${participant.firstName} ${participant.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    participant.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    participant.phone.includes(searchTerm)
  );

  const exportToCSV = () => {
    const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Prize Won', 'Review Left', 'Played At'];
    const csvContent = [
      headers.join(','),
      ...filteredParticipants.map(participant => [
        participant.firstName,
        participant.lastName,
        participant.email,
        participant.phone,
        participant.prize,
        participant.reviewLeft ? 'Yes' : 'No',
        participant.playedAt
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `${gameData?.name || 'game'}_participants.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-[12px] w-full max-w-5xl h-[85vh] flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-[#2d2d2d] text-[20px] [font-family:'Inter',Helvetica] font-semibold">
              Game Players
            </h2>
            <p className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal mt-1">
              {gameData?.name} - {participants.length} total players
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Button 
              onClick={exportToCSV}
              className="bg-[#C4BAD9] hover:bg-[#B8A8D1] text-[#2d2d2d] font-medium px-4 py-2 rounded-lg"
            >
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
            <Button 
              variant="outline" 
              onClick={onClose}
              className="text-[#6b7280] border-gray-300 hover:bg-gray-50"
            >
              Close
            </Button>
          </div>
        </div>

        {/* Search Bar */}
        <div className="p-6 border-b border-gray-200">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#6b7280]" />
            <input
              type="text"
              placeholder="Search by name, email or phone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-[#2d2d2d] text-[14px] focus:ring-2 focus:ring-[#C0FF3C] focus:border-transparent"
            />
          </div>
        </div>

        {/* Participants List */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-3">
            {filteredParticipants.map((participant) => (
              <Card key={participant.id} className="bg-gray-50 rounded-lg border border-gray-200">
                <CardContent className="p-4">
                  <div className="grid grid-cols-12 gap-4 items-center">
                    {/* Name */}
                    <div className="col-span-2">
                      <div className="flex items-center space-x-2">
                        <User className="w-4 h-4 text-[#6b7280]" />
                        <div>
                          <div className="text-[#2d2d2d] text-[14px] [font-family:'Inter',Helvetica] font-semibold">
                            {participant.firstName} {participant.lastName}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Email */}
                    <div className="col-span-3">
                      <div className="flex items-center space-x-2">
                        <Mail className="w-4 h-4 text-[#6b7280]" />
                        <div className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          {participant.email}
                        </div>
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="col-span-2">
                      <div className="flex items-center space-x-2">
                        <Phone className="w-4 h-4 text-[#6b7280]" />
                        <div className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
                          {participant.phone}
                        </div>
                      </div>
                    </div>

                    {/* Prize Won */}
                    <div className="col-span-2">
                      <div className="text-[#2d2d2d] text-[12px] [font-family:'Inter',Helvetica] font-medium">
                        {participant.prize}
                      </div>
                    </div>

                    {/* Review Status */}
                    <div className="col-span-2">
                      <div className={`px-2 py-1 rounded text-[10px] [font-family:'Inter',Helvetica] font-medium text-center ${
                        participant.reviewLeft 
                          ? 'bg-green-100 text-green-700' 
                          : 'bg-red-100 text-red-700'
                      }`}>
                        {participant.reviewLeft ? 'Review Left' : 'No Review'}
                      </div>
                    </div>

                    {/* Date */}
                    <div className="col-span-1">
                      <div className="flex items-center space-x-1">
                        <Calendar className="w-3 h-3 text-[#6b7280]" />
                        <div className="text-[#6b7280] text-[10px] [font-family:'Inter',Helvetica] font-normal">
                          {new Date(participant.playedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredParticipants.length === 0 && (
            <div className="text-center py-12">
              <div className="text-[#6b7280] text-[14px] [font-family:'Inter',Helvetica] font-normal">
                No participants found matching your search.
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-6 border-t border-gray-200">
          <div className="text-[#6b7280] text-[12px] [font-family:'Inter',Helvetica] font-normal">
            Showing {filteredParticipants.length} of {participants.length} players
          </div>
        </div>
      </div>
    </div>
  );
};