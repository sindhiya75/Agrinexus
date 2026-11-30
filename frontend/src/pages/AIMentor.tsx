import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { Farm, Field } from '../types/farm';
import { getFarmsApi, getFieldsApi } from '../services/api';
import { AgentMentorChat } from '../components/AgentMentorChat';
import { Languages, MapPin } from 'lucide-react';

export const AIMentor: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState<string>('');
  const [fields, setFields] = useState<Field[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string>('');
  const [language, setLanguage] = useState<'en' | 'ta'>('en');

  const [customLat, setCustomLat] = useState<string>('11.0168');
  const [customLng, setCustomLng] = useState<string>('76.9558');
  const [customArea, setCustomArea] = useState<string>('2.5');

  useEffect(() => {
    if (isAuthenticated) {
      getFarmsApi()
        .then((data) => {
          setFarms(data);
          if (data.length > 0) {
            setSelectedFarmId(data[0].id);
            if (data[0].latitude && data[0].longitude) {
              setCustomLat(String(data[0].latitude));
              setCustomLng(String(data[0].longitude));
              setCustomArea(data[0].total_area_hectares ? String(data[0].total_area_hectares) : '2.5');
            }
          }
        })
        .catch((err) => console.error('Error fetching farms:', err));
    }
  }, [isAuthenticated]);

  // Load fields whenever selected farm changes
  useEffect(() => {
    if (selectedFarmId) {
      getFieldsApi(selectedFarmId)
        .then((data) => {
          setFields(data);
          if (data.length > 0) {
            setSelectedFieldId(data[0].id);
          } else {
            setSelectedFieldId('');
          }
        })
        .catch((err) => {
          console.error('Error fetching fields:', err);
          setFields([]);
          setSelectedFieldId('');
        });
    } else {
      setFields([]);
      setSelectedFieldId('');
    }
  }, [selectedFarmId]);

  const handleSelectFarm = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const id = e.target.value;
    setSelectedFarmId(id);
    const f = farms.find((farm) => farm.id === id);
    if (f && f.latitude && f.longitude) {
      setCustomLat(String(f.latitude));
      setCustomLng(String(f.longitude));
      setCustomArea(f.total_area_hectares ? String(f.total_area_hectares) : '2.5');
    }
  };

  const handleSelectField = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const fldId = e.target.value;
    setSelectedFieldId(fldId);
    const fld = fields.find((f) => f.id === fldId);
    if (fld && fld.area_hectares) {
      setCustomArea(String(fld.area_hectares));
    }
  };

  return (
    <div className="space-y-4 max-w-4xl mx-auto pb-12 font-sans">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-neutral-900 tracking-tight flex items-center gap-2">
            <span>AI Farming Mentor</span>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-forest-100 text-forest-800 font-medium">
              Open-Ended Context-Aware
            </span>
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            {language === 'ta'
              ? 'பயிர் திட்டமிடல், உர மேலாண்மை, பாசனம், பூச்சி-நோய் தடுப்பு மற்றும் வரவு செலவு பற்றிய அனைத்து கேள்விகளையும் கேளுங்கள்.'
              : 'Ask any natural language question across crops, soils, weather, irrigation, pests, foliar diagnosis, and budgets.'}
          </p>
        </div>

        {/* Controls: Language + Farm + Field */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Language Toggle */}
          <button
            onClick={() => setLanguage(language === 'en' ? 'ta' : 'en')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#cfe2d5] bg-white text-xs font-medium text-forest-800 hover:bg-forest-50 transition-colors shadow-2xs"
            title="Toggle Language"
          >
            <Languages className="w-3.5 h-3.5 text-forest-600" />
            <span>{language === 'en' ? 'தமிழ்' : 'English'}</span>
          </button>

          {/* Farm Selector */}
          {farms.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={selectedFarmId}
                onChange={handleSelectFarm}
                className="bg-white border border-[#cfe2d5] text-neutral-900 text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-forest-600 shadow-2xs"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} ({f.total_area_hectares ? `${f.total_area_hectares.toFixed(1)} ha` : 'No area'})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Field Selector */}
          {fields.length > 0 && (
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-forest-600" />
              <select
                value={selectedFieldId}
                onChange={handleSelectField}
                className="bg-white border border-[#cfe2d5] text-neutral-900 text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-forest-600 shadow-2xs"
              >
                <option value="">All Fields (Entire Farm)</option>
                {fields.map((fld) => (
                  <option key={fld.id} value={fld.id}>
                    Field: {fld.name} ({fld.area_hectares ? `${fld.area_hectares} ha` : 'Parcel'})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Main Conversational Workspace */}
      <div className="bg-[#f8fbf9] border border-[#cfe2d5] rounded-2xl overflow-hidden shadow-soft">
        <AgentMentorChat
          farms={farms}
          selectedFarmId={selectedFarmId}
          selectedFieldId={selectedFieldId}
          language={language}
          customLat={customLat}
          customLng={customLng}
          customArea={customArea}
        />
      </div>
    </div>
  );
};
export default AIMentor;
