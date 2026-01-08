import { useState } from 'react'
import './App.css'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Wallet, QrCode, RefreshCw, Trash2, Eye, Settings, AlertCircle, CheckCircle2, Clock, ArrowRightLeft } from 'lucide-react'

interface Invoice {
  invoiceId: string
  address: string
  currency: string
  tokenSymbol?: string
  tokenAddress?: string
  amount: string
  status: string
  createdAt?: string
  paidAt?: string
  sweptAt?: string
  path?: string
  decimals?: number
}

interface CreateInvoiceResponse {
  invoiceId: string
  address: string
  index: number
  qrcodeBase64: string
}

function App() {
  const [apiUrl, setApiUrl] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [isConfigured, setIsConfigured] = useState(false)
  
  const [currency, setCurrency] = useState('ETH')
  const [amount, setAmount] = useState('')
  const [tokenAddress, setTokenAddress] = useState('')
  const [tokenSymbol, setTokenSymbol] = useState('')
  const [decimals, setDecimals] = useState('18')
  const [createdInvoice, setCreatedInvoice] = useState<CreateInvoiceResponse | null>(null)
  const [createLoading, setCreateLoading] = useState(false)
  const [createError, setCreateError] = useState('')
  
  const [invoices, setInvoices] = useState<Invoice[]>([])
  const [statusFilter, setStatusFilter] = useState('all')
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  
  const [viewInvoiceId, setViewInvoiceId] = useState('')
  const [viewedInvoice, setViewedInvoice] = useState<Invoice | null>(null)
  const [viewLoading, setViewLoading] = useState(false)
  const [viewError, setViewError] = useState('')
  
  const [qrDialogOpen, setQrDialogOpen] = useState(false)
  const [qrCodeData, setQrCodeData] = useState('')

  const handleConfigure = () => {
    if (apiUrl && apiKey) {
      setIsConfigured(true)
    }
  }

  const createInvoice = async () => {
    setCreateLoading(true)
    setCreateError('')
    setCreatedInvoice(null)
    
    try {
      const body: Record<string, string | number> = {
        currency,
        amount
      }
      
      if (currency === 'ERC20') {
        body.tokenAddress = tokenAddress
        body.tokenSymbol = tokenSymbol
        body.decimals = parseInt(decimals)
      }
      
      const response = await fetch(`${apiUrl}generateInvoice`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey
        },
        body: JSON.stringify(body)
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()
      setCreatedInvoice(data)
      setQrCodeData(data.qrcodeBase64)
      setQrDialogOpen(true)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create invoice')
    } finally {
      setCreateLoading(false)
    }
  }

  const listInvoices = async () => {
    setListLoading(true)
    setListError('')
    
    try {
      const url = statusFilter === 'all' 
        ? `${apiUrl}invoices`
        : `${apiUrl}invoices?status=${statusFilter}`
      
      const response = await fetch(url, {
        headers: {
          'X-API-Key': apiKey
        }
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()
      setInvoices(data.invoices || data || [])
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to list invoices')
    } finally {
      setListLoading(false)
    }
  }

  const viewInvoice = async (invoiceId?: string) => {
    const id = invoiceId || viewInvoiceId
    if (!id) return
    
    setViewLoading(true)
    setViewError('')
    
    try {
      const response = await fetch(`${apiUrl}invoices/${id}`, {
        headers: {
          'X-API-Key': apiKey
        }
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      const data = await response.json()
      setViewedInvoice(data)
    } catch (err) {
      setViewError(err instanceof Error ? err.message : 'Failed to view invoice')
    } finally {
      setViewLoading(false)
    }
  }

  const updateInvoiceStatus = async (invoiceId: string, newStatus: string) => {
    try {
      const response = await fetch(`${apiUrl}invoices/${invoiceId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey
        },
        body: JSON.stringify({ status: newStatus })
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      listInvoices()
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to update invoice')
    }
  }

  const deleteInvoice = async (invoiceId: string) => {
    try {
      const response = await fetch(`${apiUrl}invoices/${invoiceId}`, {
        method: 'DELETE',
        headers: {
          'X-API-Key': apiKey
        }
      })
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }
      
      listInvoices()
    } catch (err) {
      setListError(err instanceof Error ? err.message : 'Failed to delete invoice')
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200"><Clock className="w-3 h-3 mr-1" />Pending</Badge>
      case 'paid':
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200"><CheckCircle2 className="w-3 h-3 mr-1" />Paid</Badge>
      case 'swept':
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200"><ArrowRightLeft className="w-3 h-3 mr-1" />Swept</Badge>
      case 'cancelled':
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200"><AlertCircle className="w-3 h-3 mr-1" />Cancelled</Badge>
      default:
        return <Badge variant="outline">{status}</Badge>
    }
  }

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mb-4">
              <Settings className="w-6 h-6 text-purple-600" />
            </div>
            <CardTitle className="text-2xl">Digital Asset Payments</CardTitle>
            <CardDescription>Configure your API connection to get started</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="apiUrl">API URL</Label>
              <Input
                id="apiUrl"
                placeholder="https://your-api-gateway-url/"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="apiKey">API Key</Label>
              <Input
                id="apiKey"
                type="password"
                placeholder="Your API Key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
            <Button className="w-full" onClick={handleConfigure} disabled={!apiUrl || !apiKey}>
              Connect
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Get your API URL and Key from AWS CloudFormation outputs after deploying the stack
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="container mx-auto p-6">
        <header className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-500 rounded-lg flex items-center justify-center">
                <Wallet className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-white">Digital Asset Payments</h1>
                <p className="text-purple-200 text-sm">Serverless Crypto Invoice System</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setIsConfigured(false)}>
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </Button>
          </div>
        </header>

        <Tabs defaultValue="create" className="space-y-6">
          <TabsList className="bg-white/10 border-0">
            <TabsTrigger value="create" className="data-[state=active]:bg-white">Create Invoice</TabsTrigger>
            <TabsTrigger value="list" className="data-[state=active]:bg-white">List Invoices</TabsTrigger>
            <TabsTrigger value="view" className="data-[state=active]:bg-white">View Invoice</TabsTrigger>
          </TabsList>

          <TabsContent value="create">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <QrCode className="w-5 h-5" />
                  Create New Invoice
                </CardTitle>
                <CardDescription>Generate a new payment invoice with QR code</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Currency Type</Label>
                    <Select value={currency} onValueChange={setCurrency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ETH">ETH (Native)</SelectItem>
                        <SelectItem value="ERC20">ERC20 Token</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="amount">Amount</Label>
                    <Input
                      id="amount"
                      placeholder="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </div>
                </div>

                {currency === 'ERC20' && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 bg-slate-50 rounded-lg">
                    <div className="space-y-2">
                      <Label htmlFor="tokenAddress">Token Address</Label>
                      <Input
                        id="tokenAddress"
                        placeholder="0x..."
                        value={tokenAddress}
                        onChange={(e) => setTokenAddress(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="tokenSymbol">Token Symbol</Label>
                      <Input
                        id="tokenSymbol"
                        placeholder="USDC"
                        value={tokenSymbol}
                        onChange={(e) => setTokenSymbol(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="decimals">Decimals</Label>
                      <Input
                        id="decimals"
                        placeholder="18"
                        value={decimals}
                        onChange={(e) => setDecimals(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {createError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{createError}</AlertDescription>
                  </Alert>
                )}

                <Button onClick={createInvoice} disabled={createLoading || !amount}>
                  {createLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <QrCode className="w-4 h-4 mr-2" />
                      Generate Invoice
                    </>
                  )}
                </Button>

                {createdInvoice && (
                  <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                    <h3 className="font-semibold text-green-800 mb-2">Invoice Created Successfully!</h3>
                    <div className="space-y-1 text-sm">
                      <p><span className="font-medium">Invoice ID:</span> {createdInvoice.invoiceId}</p>
                      <p><span className="font-medium">Address:</span> <code className="bg-green-100 px-1 rounded text-xs">{createdInvoice.address}</code></p>
                      <p><span className="font-medium">Index:</span> {createdInvoice.index}</p>
                    </div>
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => { setQrCodeData(createdInvoice.qrcodeBase64); setQrDialogOpen(true); }}>
                      <QrCode className="w-4 h-4 mr-2" />
                      Show QR Code
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="list">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Invoice List</CardTitle>
                    <CardDescription>View and manage all invoices</CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="w-32">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All</SelectItem>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                        <SelectItem value="swept">Swept</SelectItem>
                        <SelectItem value="cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                    <Button onClick={listInvoices} disabled={listLoading}>
                      {listLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {listError && (
                  <Alert variant="destructive" className="mb-4">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{listError}</AlertDescription>
                  </Alert>
                )}

                {invoices.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Wallet className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>No invoices found. Click refresh to load invoices.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Invoice ID</TableHead>
                          <TableHead>Currency</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Created</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoices.map((invoice) => (
                          <TableRow key={invoice.invoiceId}>
                            <TableCell className="font-mono text-xs">{invoice.invoiceId.slice(0, 8)}...</TableCell>
                            <TableCell>{invoice.tokenSymbol || invoice.currency}</TableCell>
                            <TableCell>{invoice.amount}</TableCell>
                            <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                            <TableCell className="text-xs">{invoice.createdAt ? new Date(invoice.createdAt).toLocaleDateString() : '-'}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="sm" onClick={() => { setViewInvoiceId(invoice.invoiceId); viewInvoice(invoice.invoiceId); }}>
                                  <Eye className="w-4 h-4" />
                                </Button>
                                {invoice.status === 'pending' && (
                                  <>
                                    <Button variant="ghost" size="sm" onClick={() => updateInvoiceStatus(invoice.invoiceId, 'cancelled')}>
                                      <AlertCircle className="w-4 h-4 text-orange-500" />
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => deleteInvoice(invoice.invoiceId)}>
                                      <Trash2 className="w-4 h-4 text-red-500" />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="view">
            <Card>
              <CardHeader>
                <CardTitle>View Invoice Details</CardTitle>
                <CardDescription>Look up a specific invoice by ID</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter Invoice ID"
                    value={viewInvoiceId}
                    onChange={(e) => setViewInvoiceId(e.target.value)}
                    className="flex-1"
                  />
                  <Button onClick={() => viewInvoice()} disabled={viewLoading || !viewInvoiceId}>
                    {viewLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                  </Button>
                </div>

                {viewError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{viewError}</AlertDescription>
                  </Alert>
                )}

                {viewedInvoice && (
                  <div className="p-4 bg-slate-50 rounded-lg space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold">Invoice Details</h3>
                      {getStatusBadge(viewedInvoice.status)}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Invoice ID</p>
                        <p className="font-mono">{viewedInvoice.invoiceId}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Address</p>
                        <p className="font-mono text-xs break-all">{viewedInvoice.address}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Currency</p>
                        <p>{viewedInvoice.tokenSymbol || viewedInvoice.currency}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Amount</p>
                        <p>{viewedInvoice.amount}</p>
                      </div>
                      {viewedInvoice.tokenAddress && (
                        <div className="md:col-span-2">
                          <p className="text-muted-foreground">Token Address</p>
                          <p className="font-mono text-xs break-all">{viewedInvoice.tokenAddress}</p>
                        </div>
                      )}
                      {viewedInvoice.path && (
                        <div>
                          <p className="text-muted-foreground">Derivation Path</p>
                          <p className="font-mono text-xs">{viewedInvoice.path}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-muted-foreground">Created At</p>
                        <p>{viewedInvoice.createdAt ? new Date(viewedInvoice.createdAt).toLocaleString() : '-'}</p>
                      </div>
                      {viewedInvoice.paidAt && (
                        <div>
                          <p className="text-muted-foreground">Paid At</p>
                          <p>{new Date(viewedInvoice.paidAt).toLocaleString()}</p>
                        </div>
                      )}
                      {viewedInvoice.sweptAt && (
                        <div>
                          <p className="text-muted-foreground">Swept At</p>
                          <p>{new Date(viewedInvoice.sweptAt).toLocaleString()}</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={qrDialogOpen} onOpenChange={setQrDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Payment QR Code</DialogTitle>
              <DialogDescription>
                Scan this QR code to make the payment
              </DialogDescription>
            </DialogHeader>
            <div className="flex items-center justify-center p-4">
              {qrCodeData && (
                <img src={qrCodeData} alt="Payment QR Code" className="max-w-full h-auto" />
              )}
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  )
}

export default App
