import { useState, useEffect } from 'react';
import { Can } from '../../../components/common/Can';
import { useForm } from 'react-hook-form';
import api, { humanizeAxiosError, resolveFileUrl } from '../../../services/api';
import { Save, Building, Phone, Mail, Globe, Upload, Share2, MessageCircle, Bot, CalendarClock, BellRing, AlarmClock, BookOpen, ShieldAlert, PlugZap, KeyRound, Landmark, MapPin, Clock, type LucideIcon } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { alertError, alertConfirm, toastSuccess, toastError } from '../../../utils/alerts';
import WhatsappLinesSection from './WhatsappLinesSection';
import AgentSettingsSection, { type AgentView } from './AgentSettingsSection';
import IntegrationsSection from './IntegrationsSection';
import ConnectionsSection from './ConnectionsSection';
import CreditInstitutionsSection from './CreditInstitutionsSection';

type ConfigTab = 'empresa' | 'contacto' | 'credit' | 'whatsapp' | 'connections' | 'integrations' | AgentView;

/** Tabs de Configuración, agrupadas por tema. */
const CONFIG_TABS: { id: ConfigTab; label: string; shortLabel: string; icon: LucideIcon }[] = [
  { id: 'empresa', label: 'Empresa', shortLabel: 'Empresa', icon: Building },
  { id: 'contacto', label: 'Contacto y redes', shortLabel: 'Contacto', icon: Share2 },
  { id: 'credit', label: 'Créditos', shortLabel: 'Créditos', icon: Landmark },
  { id: 'whatsapp', label: 'Líneas de WhatsApp', shortLabel: 'WhatsApp', icon: MessageCircle },
  { id: 'agent', label: 'Agente IA', shortLabel: 'Agente', icon: Bot },
  { id: 'schedule', label: 'Agenda de visitas', shortLabel: 'Agenda', icon: CalendarClock },
  { id: 'alerts', label: 'Avisos de propiedades', shortLabel: 'Avisos', icon: BellRing },
  { id: 'outreach', label: 'Recordatorios y seguimiento', shortLabel: 'Seguim.', icon: AlarmClock },
  { id: 'faq', label: 'Información para el agente', shortLabel: 'Info IA', icon: BookOpen },
  { id: 'audit', label: 'Auditoría IA', shortLabel: 'Auditoría', icon: ShieldAlert },
  { id: 'connections', label: 'Conexiones', shortLabel: 'Conex.', icon: KeyRound },
  { id: 'integrations', label: 'Integraciones', shortLabel: 'Integr.', icon: PlugZap },
];
const AGENT_TABS: ConfigTab[] = ['agent', 'schedule', 'alerts', 'outreach', 'faq', 'audit'];

/** Datos de la oficina que el agente IA puede decir. Se guardan en /agent-settings, no en /configuration. */
const OFFICE_FIELDS = [
  { key: 'officeAddress', label: 'Dirección', placeholder: 'Calles y cantón', icon: MapPin, rules: { maxLength: { value: 300, message: 'Máximo 300 caracteres' } } },
  { key: 'officeMapsUrl', label: 'Google Maps', placeholder: 'https://maps.app.goo.gl/…', icon: Globe, rules: { pattern: { value: /^\s*https?:\/\/[^\s/]+\.\S+\s*$/i, message: 'Pega el enlace completo, con https://' } } },
  { key: 'officeHours', label: 'Horario de oficina', placeholder: 'de 8:30 de la mañana a 5:30 de la tarde', icon: Clock, rules: { maxLength: { value: 200, message: 'Máximo 200 caracteres' } } },
] as const;

export const ConfigurationPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as ConfigTab | null;
  const activeTab: ConfigTab = CONFIG_TABS.some((t) => t.id === tabParam) ? (tabParam as ConfigTab) : 'empresa';
  const setActiveTab = (tab: ConfigTab) => setSearchParams(tab === 'empresa' ? {} : { tab }, { replace: true });
  const isAgentTab = AGENT_TABS.includes(activeTab);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [currentLogoId, setCurrentLogoId] = useState<string | null>(null);
  // Sin los datos cargados no se muestran ni se envían: guardarlos vacíos borraría los existentes.
  const [officeLoaded, setOfficeLoaded] = useState(false);
  
  const { register, handleSubmit, reset, formState: { errors } } = useForm({
    defaultValues: {
      companyName: '',
      businessName: '',
      ruc: '',
      phone: '',
      email: '',
      facebookProfile: '',
      instagramProfile: '',
      youtubeProfile: '',
      tiktokProfile: '',
      whatsappLink: '',
      officeAddress: '',
      officeMapsUrl: '',
      officeHours: ''
    }
  });

  useEffect(() => {
    fetchConfiguration();
  }, []);

  const fetchConfiguration = async () => {
    try {
      const [response, agentRes] = await Promise.all([
        api.get('/configuration'),
        api.get('/agent-settings').catch(() => null),
      ]);
      const agentSettings = agentRes?.data?.settings;
      setOfficeLoaded(!!agentSettings);
      reset({
        ...response.data,
        ...Object.fromEntries(OFFICE_FIELDS.map(({ key }) => [key, agentSettings?.[key] ?? ''])),
      });
      if (response.data) {
        if (response.data.logo) {
          setLogoPreview(resolveFileUrl(response.data.logo));
          setCurrentLogoId(response.data.logo.id);
        }
      }
    } catch (error) {
      console.error('Error fetching configuration:', error);
      toastError('Error al cargar la configuración');
    } finally {
      setInitialLoading(false);
    }
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validar tipo de archivo
      const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
      if (!validTypes.includes(file.type)) {
        toastError('Por favor, sube solo imágenes PNG o JPG');
        return;
      }
      
      // Validar tamaño (2MB)
      const maxSize = 2 * 1024 * 1024; // 2MB
      if (file.size > maxSize) {
        toastError('La imagen no debe pesar más de 2MB');
        return;
      }

      setLogoFile(file);
      
      // Crear preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogoPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      
      toastSuccess('Logo seleccionado correctamente');
    }
  };

  const uploadLogo = async () => {
    if (!logoFile) return null;
    
    const formData = new FormData();
    formData.append('file', logoFile);
    formData.append('description', 'Company logo');
    
    try {
      const response = await api.post('/files/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      return response.data.id;
    } catch (error) {
      console.error('Error uploading logo:', error);
      throw new Error('Error al subir el logo');
    }
  };

  // Función para limpiar campos vacíos antes de enviar
  const cleanEmptyFields = (data: any) => {
    const cleaned = { ...data };
    
    // Limpiar campos de URL que estén vacíos
    const urlFields = ['email', 'facebookProfile', 'instagramProfile', 'youtubeProfile', 'tiktokProfile', 'whatsappLink'];
    urlFields.forEach(field => {
      if (cleaned[field] === '') {
        delete cleaned[field];
      }
    });
    
    return cleaned;
  };

  // Función para filtrar solo campos permitidos
  const filterAllowedFields = (data: any) => {
    const allowedFields = [
      'companyName', 'businessName', 'ruc', 'phone', 'email',
      'facebookProfile', 'instagramProfile', 'youtubeProfile', 'tiktokProfile', 'whatsappLink'
    ];
    
    const filtered: any = {};
    allowedFields.forEach(field => {
      if (data[field] !== undefined) {
        filtered[field] = data[field];
      }
    });
    
    return filtered;
  };

  const onSubmit = async (data: any) => {
    // Confirmar antes de guardar
    const confirm = await alertConfirm('¿Guardar cambios?', '¿Estás seguro de guardar la configuración de la empresa?');
    if (!confirm.isConfirmed) return;

    setLoading(true);
    
    try {
      let logoId = currentLogoId;
      
      // Subir nuevo logo si se seleccionó uno
      if (logoFile) {
        logoId = await uploadLogo();
      }
      
      // Limpiar campos vacíos y filtrar solo los permitidos
      const cleanedData = cleanEmptyFields(data);
      const filteredData = filterAllowedFields(cleanedData);
      
      const configData = {
        ...filteredData,
        logoId: logoId || undefined
      };
      
      // Intentar actualizar o crear
      try {
        await api.patch('/configuration', configData);
      } catch (error) {
        // Si falla, crear nuevo
        await api.post('/configuration', configData);
      }

      if (officeLoaded) {
        try {
          await api.patch(
            '/agent-settings',
            Object.fromEntries(OFFICE_FIELDS.map(({ key }) => [key, data[key]?.trim() || null])),
          );
        } catch (error) {
          const { title, message } = humanizeAxiosError(error);
          throw new Error(`No se guardaron los datos de la oficina (el resto sí). ${message || title}`);
        }
      }
      
      toastSuccess('Configuración guardada exitosamente');
      // Limpiar el archivo después de guardar
      setLogoFile(null);
    } catch (error: any) {
      console.error('Error saving configuration:', error);
      alertError('Error', error.message || 'Error al guardar la configuración');
    } finally {
      setLoading(false);
    }
  };

  // Si falta un campo obligatorio de otra tab, se salta a esa tab para que se vea el error.
  const onInvalid = (errs: Record<string, unknown>) => {
    const empresaFields = ['companyName', 'businessName', 'ruc'];
    setActiveTab(Object.keys(errs).some((k) => empresaFields.includes(k)) ? 'empresa' : 'contacto');
    toastError('Revisa los campos marcados');
  };

  if (initialLoading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-200 rounded w-64 mx-auto mb-4"></div>
          <div className="h-4 bg-gray-200 rounded w-48 mx-auto"></div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-800">Configuración</h1>
        <div className="text-sm text-gray-500">
          {logoFile && (
            <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
              <span className="w-2 h-2 bg-blue-400 rounded-full mr-1"></span>
              Logo pendiente de guardar
            </span>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 max-w-5xl">
        <div className="border-b border-gray-200 bg-gray-50 px-2 sm:px-4 md:px-6 rounded-t-xl">
          <nav className="-mb-px flex overflow-x-auto" aria-label="Secciones de configuración">
            {CONFIG_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative min-w-fit flex items-center gap-2 px-2 sm:px-3 md:px-4 py-3 sm:py-4 border-b-2 font-medium text-sm whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? 'border-blue-600 text-blue-600 bg-white shadow-sm'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 hover:bg-white/50'
                  }`}
                >
                  <Icon className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-105'}`} />
                  <span className="hidden md:inline">{tab.label}</span>
                  <span className="md:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-6">
      <form onSubmit={handleSubmit(onSubmit, onInvalid)} className={activeTab === 'empresa' || activeTab === 'contacto' ? 'block' : 'hidden'}>
        <div className={activeTab === 'empresa' ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : 'hidden'}>
          {/* Logo Section */}
          <div className="md:col-span-2">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b">Logo de la Empresa</h3>
            <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50 hover:border-blue-400 transition-colors">
              <div className="h-24 w-24 bg-gray-200 rounded-full flex items-center justify-center mb-4 overflow-hidden border-2 border-gray-300">
                {logoPreview ? (
                  <img 
                    src={logoPreview} 
                    alt="Logo de la empresa" 
                    className="w-full h-full object-cover rounded-full"
                  />
                ) : (
                  <Building size={40} className="text-gray-400" />
                )}
              </div>
              <label className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium cursor-pointer bg-white px-4 py-2 rounded-lg border border-blue-200 hover:bg-blue-50 transition-all">
                <Upload size={18} />
                {logoPreview ? 'Cambiar Logo' : 'Subir Logo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              <p className="text-xs text-gray-500 mt-2">Formatos: PNG, JPG • Máx: 2MB</p>
              {logoFile && (
                <p className="text-xs text-blue-600 mt-1 font-medium">
                  ✓ Logo listo para guardar
                </p>
              )}
            </div>
          </div>

          <div className="md:col-span-2">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b">Información General</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Nombre Comercial *</label>
            <input
              type="text"
              {...register('companyName', { required: 'El nombre comercial es requerido' })}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              placeholder="Ej: Inmobiliaria Bryan"
            />
            {errors.companyName && <span className="text-red-500 text-xs mt-1 block">{errors.companyName.message as string}</span>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Razón Social *</label>
            <input
              type="text"
              {...register('businessName', { required: 'La razón social es requerida' })}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
            />
            {errors.businessName && <span className="text-red-500 text-xs mt-1 block">{errors.businessName.message as string}</span>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">RUC *</label>
            <input
              type="text"
              {...register('ruc', { 
                required: 'El RUC es requerido',
                minLength: { value: 13, message: 'El RUC debe tener 13 caracteres' }
              })}
              className="w-full p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
              placeholder="Ingrese los 13 dígitos del RUC"
            />
            {errors.ruc && <span className="text-red-500 text-xs mt-1 block">{errors.ruc.message as string}</span>}
          </div>

        </div>

        <div className={activeTab === 'contacto' ? 'grid grid-cols-1 md:grid-cols-2 gap-8' : 'hidden'}>
          <div className="md:col-span-2">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b">Contacto</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Teléfono Principal *</label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="text"
                {...register('phone', { required: 'El teléfono es requerido' })}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="0999999999"
              />
            </div>
            {errors.phone && <span className="text-red-500 text-xs mt-1 block">{errors.phone.message as string}</span>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Email de Contacto</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="email"
                {...register('email')}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="contacto@empresa.com"
              />
            </div>
          </div>

          {officeLoaded && (
            <>
              <div className="md:col-span-2">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b mt-4">Oficina y contacto</h3>
              </div>
              {OFFICE_FIELDS.map(({ key, label, placeholder, icon: Icon, rules }) => (
                <div key={key}>
                  <label htmlFor={key} className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
                  <div className="relative">
                    <Icon className="absolute left-3 top-2.5 text-gray-400" size={18} />
                    <input
                      id={key}
                      type="text"
                      {...register(key, rules)}
                      className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                      placeholder={placeholder}
                    />
                  </div>
                  {errors[key] && <span className="text-red-500 text-xs mt-1 block">{errors[key]?.message as string}</span>}
                </div>
              ))}
            </>
          )}

          <div className="md:col-span-2">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b mt-4">Redes Sociales</h3>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Facebook (URL)</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="url"
                {...register('facebookProfile')}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="https://facebook.com/empresa"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Instagram (URL)</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="url"
                {...register('instagramProfile')}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="https://instagram.com/empresa"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">YouTube (URL)</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="url"
                {...register('youtubeProfile')}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="https://youtube.com/empresa"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">TikTok (URL)</label>
            <div className="relative">
              <Globe className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="url"
                {...register('tiktokProfile')}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="https://tiktok.com/@empresa"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">WhatsApp (URL)</label>
            <div className="relative">
              <Phone className="absolute left-3 top-2.5 text-gray-400" size={18} />
              <input
                type="url"
                {...register('whatsappLink')}
                className="w-full pl-10 p-2 border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors"
                placeholder="https://wa.me/593999999999"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-8 pt-6 border-t border-gray-200">
          <Can module="configuration" action="edit">
          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-lg hover:bg-blue-700 flex items-center gap-2 disabled:bg-blue-400 disabled:cursor-not-allowed transition-all font-medium shadow-sm hover:shadow-md"
          >
            <Save size={20} />
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Guardando...
              </>
            ) : (
              'Guardar Configuración'
            )}
          </button>
          </Can>
        </div>
      </form>

        <div className={activeTab === 'whatsapp' ? 'block' : 'hidden'}>
          <WhatsappLinesSection />
        </div>
        {activeTab === 'credit' && <CreditInstitutionsSection />}
        {activeTab === 'connections' && <ConnectionsSection />}
        {activeTab === 'integrations' && <IntegrationsSection />}
        <div className={isAgentTab ? 'block' : 'hidden'}>
          <AgentSettingsSection view={isAgentTab ? (activeTab as AgentView) : 'agent'} />
        </div>
        </div>
      </div>
    </div>
  );
};