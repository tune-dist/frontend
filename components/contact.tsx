'use client'

import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent } from '@/components/ui/card'
import {
    ContactRecaptchaNotice,
    executeRecaptcha,
    isRecaptchaConfigured,
} from '@/components/contact-recaptcha'
import {
    Mail,
    Send,
    Loader2,
    MessageSquare,
    MapPin,
    Phone
} from 'lucide-react'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/lib/get-error-message'
import { socialLinks } from '@/components/social-icons'
import { sendContactMessage } from '@/lib/api/contact'

const contactInfo = [
    {
        icon: Mail,
        label: 'Email',
        value: 'info@kratolib.com',
        href: 'mailto:info@kratolib.com',
    },
    {
        icon: Phone,
        label: 'Phone',
        value: '02717448117',
        href: 'tel:02717448117',
    },
    {
        icon: MapPin,
        label: 'Office',
        value: '4044, The Retail Park, Rajyash City, Bopal, Ahmedabad, Gujarat - 380058',
        href: 'https://maps.app.goo.gl/cBdE7266yixTmdHA6',
    },
]

/** The heading is an h1 on /contact; pages that already have an h1 pass "h2". */
export default function Contact({ headingLevel: Heading = 'h1' }: { headingLevel?: 'h1' | 'h2' }) {
    const searchParams = useSearchParams()
    const planFromUrl = searchParams.get('plan')
    const [isLoading, setIsLoading] = useState(false)
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        subject: '',
        message: '',
        plan: '',
    })

    // Auto-fill plan and subject from URL (e.g. the Enterprise "Contact sales" button)
    useEffect(() => {
        if (planFromUrl) {
            setFormData(prev => ({
                ...prev,
                plan: planFromUrl,
                subject: prev.subject || `${planFromUrl} plan enquiry`,
            }))
        }
    }, [planFromUrl])

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()

        if (!isRecaptchaConfigured()) {
            toast.error('Contact form is not fully configured. Please email info@kratolib.com.')
            return
        }

        setIsLoading(true)

        try {
            const token = await executeRecaptcha()
            await sendContactMessage({
                name: formData.name,
                email: formData.email,
                subject: formData.subject,
                message: formData.message,
                ...(formData.plan ? { plan: formData.plan } : {}),
                recaptchaToken: token,
            })
            toast.success('Message sent successfully! We\'ll get back to you soon.')
            setFormData({ name: '', email: '', subject: '', message: '', plan: '' })
        } catch (error: any) {
            console.error('Failed to send message:', error)
            toast.error(getErrorMessage(error, 'Failed to send message. Please try again later.'))
        } finally {
            setIsLoading(false)
        }
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setFormData(prev => ({
            ...prev,
            [e.target.name]: e.target.value
        }))
    }

    return (
        <section id="contact" className="py-14 md:py-20 bg-background relative overflow-hidden">
            {/* Background decoration */}
            <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-0 right-0 w-96 h-96 animated-gradient-bg rounded-full blur-3xl opacity-10" />
                <div className="absolute bottom-0 left-0 w-96 h-96 animated-gradient-bg rounded-full blur-3xl opacity-10" />
            </div>

            <div className="container mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
                <motion.div
                    className="text-center mb-10 md:mb-16"
                    initial={{ opacity: 0, y: 20 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.6 }}
                >
                    <Heading className="text-3xl sm:text-4xl md:text-5xl font-bold mb-4 font_heading">
                        Contact KratoLib{' '}<br />
                        <span className="animated-gradient">Support for Music Distribution Questions</span>
                    </Heading>
                    <p className="text-base md:text-lg text-muted-foreground max-w-2xl mx-auto">
                        Have questions about distributing your music? We're here to help you every step of the way.
                    </p>
                </motion.div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 max-w-6xl mx-auto">
                    {/* Contact Form */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6 }}
                    >
                        <Card className="border-white/10 bg-card/50 backdrop-blur-sm">
                            <CardContent className="p-6 md:p-8">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-10 h-10 rounded-full animated-gradient-bg flex items-center justify-center">
                                        <MessageSquare className="h-5 w-5 text-white" />
                                    </div>
                                    <div>
                                        <h3 className="text-xl font-semibold">Send us a message</h3>
                                        <p className="text-sm text-muted-foreground">We&apos;ll get back to you soon</p>
                                    </div>
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-5">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="name">Name</Label>
                                            <Input
                                                id="name"
                                                name="name"
                                                placeholder="Your name"
                                                value={formData.name}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="email">Email</Label>
                                            <Input
                                                id="email"
                                                name="email"
                                                type="email"
                                                placeholder="you@example.com"
                                                value={formData.email}
                                                onChange={handleChange}
                                                required
                                            />
                                        </div>
                                    </div>


                                    <div className="space-y-2">
                                        <Label htmlFor="subject">Subject</Label>
                                        <Input
                                            id="subject"
                                            name="subject"
                                            placeholder="How can we help?"
                                            value={formData.subject}
                                            onChange={handleChange}
                                            required
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="message">Message</Label>
                                        <textarea
                                            id="message"
                                            name="message"
                                            rows={5}
                                            placeholder="Tell us more about your inquiry..."
                                            value={formData.message}
                                            onChange={handleChange}
                                            required
                                            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
                                        />
                                    </div>

                                    <ContactRecaptchaNotice />

                                    <Button type="submit" className="w-full animated-gradient-bg border-0 text-white" size="lg" disabled={isLoading}>
                                        {isLoading ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Sending...
                                            </>
                                        ) : (
                                            <>
                                                <Send className="mr-2 h-4 w-4" />
                                                Send Message
                                            </>
                                        )}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    </motion.div>

                    {/* Contact Info */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        whileInView={{ opacity: 1, x: 0 }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                        className="flex flex-col justify-center"
                    >
                        <div className="mb-10">
                            <h3 className="text-3xl md:text-4xl font-bold text-white mb-6 leading-tight font_heading">
                                Tell us what you <br className="hidden md:block" />
                                need and we'll <br className="hidden md:block" />
                                <span className='animated-gradient'>reply fast. </span>
                            </h3>
                            <p className="text-muted-foreground text-base md:text-lg mb-0 max-w-md">
                                Distribution help, custom pricing, marketing retainers, or partnerships—drop a note and we'll route it to the right specialist.
                            </p>
                        </div>
                        <div className="space-y-8">
                            {/* Contact Details */}
                            <div className="space-y-6">
                                {contactInfo.map((item, index) => (
                                    <motion.a
                                        key={item.label}
                                        href={item.href}
                                        initial={{ opacity: 0, y: 10 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        viewport={{ once: true }}
                                        transition={{ duration: 0.4, delay: 0.3 + index * 0.1 }}
                                        className="flex items-center gap-4 transition-all duration-300 group"
                                        target='_blank'
                                    >
                                        <div className="w-12 h-12 rounded-full bg-primary/10 flex flex-shrink-0 items-center justify-center group-hover:bg-primary/20 transition-colors">
                                            <item.icon className="h-5 w-5 text-primary" />
                                        </div>
                                        <div>
                                            <p className="text-sm text-muted-foreground">{item.label}</p>
                                            <p className="font-medium group-hover:text-primary transition-colors">{item.value}</p>
                                        </div>
                                    </motion.a>
                                ))}
                            </div>

                            {/* Social Links */}
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                transition={{ duration: 0.4, delay: 0.6 }}
                                className="pt-6 border-t border-border/50"
                            >
                                <p className="text-sm text-muted-foreground mb-4">Follow us on social media</p>
                                <div className="flex gap-4">
                                    {socialLinks.map((social) => (
                                        <a
                                            key={social.label}
                                            href={social.href}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="w-12 h-12 rounded-full bg-card border border-border/50 flex items-center justify-center hover:border-primary/50 hover:bg-primary/10 transition-all duration-300 group"
                                            aria-label={social.label}
                                        >
                                            <social.icon className={`h-5 w-5 transition-colors ${social.color || 'text-muted-foreground group-hover:text-primary'}`} />
                                        </a>
                                    ))}
                                </div>
                            </motion.div>


                        </div>
                    </motion.div>
                </div>
            </div>
        </section>
    )
}
